"""Parser clínico determinista de texto de laboratorio hacia biomarcadores DOC-09.

Ignora intencionalmente cabeceras personales (nombre, cédula, correo, teléfono)
para cumplir el principio de minimización de datos de la LOPDP (ADR-07), descarta
rangos de referencia previos o posteriores al resultado y excluye muestras o pruebas
no equivalentes (ej. creatinina en orina o glucosa postprandial).
"""

import re
import unicodedata

from app.core.schemas import BiomarkerCode, ExtractedBiomarker

# Orden canónico consistente con los ejemplos de DOC-09
BIOMARKER_ORDER: tuple[BiomarkerCode, ...] = (
    "TRIGLYCERIDES",
    "HBA1C",
    "GLUCOSE",
    "BP",
    "CREATININE",
)

_LABEL_PATTERNS: dict[BiomarkerCode, re.Pattern[str]] = {
    "TRIGLYCERIDES": re.compile(r"\b(?:trigliceridos|triglycerides|tg)\b", re.IGNORECASE),
    "HBA1C": re.compile(
        r"\b(?:hemoglobina\s+glic(?:os)?ilada|hemoglobina\s+glucosilada|"
        r"hemoglobina\s+a1c|hba1c|a1c)\b",
        re.IGNORECASE,
    ),
    "GLUCOSE": re.compile(
        r"\b(?:glucosa(?:\s+en\s+ayunas|\s+basal|\s+serica)?|"
        r"glicemia(?:\s+en\s+ayunas|\s+basal)?|fasting\s+glucose|glucose)\b",
        re.IGNORECASE,
    ),
    "BP": re.compile(
        r"\b(?:presion\s+arterial|tension\s+arterial|blood\s+pressure|ta|pa|bp)\b",
        re.IGNORECASE,
    ),
    "CREATININE": re.compile(
        r"\b(?:creatinina(?:\s+serica|\s+en\s+suero|\s+en\s+sangre)?|"
        r"serum\s+creatinine|creatinine)\b",
        re.IGNORECASE,
    ),
}

# Líneas que corresponden a otros exámenes o muestras no comparables con DOC-05
_EXCLUSION_PATTERNS: dict[BiomarkerCode, re.Pattern[str]] = {
    "GLUCOSE": re.compile(
        r"(?:"
        r"\bpost[\s-]?prandial\b|\bpos[\s-]?prandial\b|"
        r"\bpost[\s-]?carga\b|\bpos[\s-]?carga\b|\bpost[\s-]?ingesta\b|"
        r"\bsobrecarga\b|\btolerancia\b|\bcurva\s+de\s+glucosa\b|"
        r"\bptog\b|\bogtt\b|\b[123]\s*(?:h|hs|hrs|hora|horas)\b|"
        r"\baleatori[ao]\b|\bal\s+azar\b|\brandom\b|\bcapilar\b|"
        r"\borina\b|\burinari[ao]\b|\bglucosuria\b|\blcr\b|cefalorraquide|"
        r"promedio\s+estimad|\beag\b"
        r")",
        re.IGNORECASE,
    ),
    "CREATININE": re.compile(
        r"(?:"
        r"\borina\b|\burinari[ao]\b|\burine\b|"
        r"\bdepuracion\b|\bclearance\b|\baclaramiento\b|"
        r"\b24\s*(?:h|hs|hrs|hora|horas)\b|"
        r"microalbumin|albumin|\bproteina\b|"
        r"\brelacion\b|\bindice\b|\bcociente\b|\bratio\b|"
        r"ml\s*/\s*min|mg\s*/\s*g\b|g\s*/\s*24"
        r")",
        re.IGNORECASE,
    ),
    "TRIGLYCERIDES": re.compile(
        r"(?:\brelacion\b|\bindice\b|\bcociente\b|\bratio\b|\bhdl\b|\bldl\b)",
        re.IGNORECASE,
    ),
}

_NUMERIC_BOUNDS: dict[BiomarkerCode, tuple[float, float, str]] = {
    "TRIGLYCERIDES": (20.0, 2000.0, "mg/dL"),
    "HBA1C": (3.0, 20.0, "%"),
    "GLUCOSE": (30.0, 600.0, "mg/dL"),
    "CREATININE": (0.2, 15.0, "mg/dL"),
}

# Fechas y rangos/cotas de referencia que deben ignorarse antes de leer el resultado real
_DATE_RE = re.compile(
    r"(?<!\d)(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})(?!\d)"
)
_REF_BP_RANGE_RE = re.compile(
    r"(?<!\d)\d{2,3}\s*/\s*\d{2,3}\s*(?:-|–|—|~|\.{2,}|\ba\b|\bto\b)\s*\d{2,3}\s*/\s*\d{2,3}(?![/\d])",
    re.IGNORECASE,
)
_REF_BP_COMP_RE = re.compile(
    r"(?:<=|>=|<|>|≤|≥|\bmenor(?:es)?\s+(?:a|que|de)\b|\bmenos\s+de\b|"
    r"\binferior(?:es)?\s+a\b|\bmayor(?:es)?\s+(?:a|que|de)\b|"
    r"\bsuperior(?:es)?\s+a\b|\bhasta\b|\bup\s+to\b|\bless\s+than\b|\bbelow\b)"
    r"\s*\d{2,3}\s*/\s*\d{2,3}(?![/\d])",
    re.IGNORECASE,
)
_REF_NUM_RANGE_RE = re.compile(
    r"(?<![a-zA-Z0-9.,/])\d+(?:[.,]\d{1,3})?\s*"
    r"(?:-|–|—|~|\.{2,}|\ba\b|\bto\b)\s*"
    r"\d+(?:[.,]\d{1,3})?(?![0-9.,/])",
    re.IGNORECASE,
)
_REF_NUM_COMP_RE = re.compile(
    r"(?:<=|>=|<|>|≤|≥|\bmenor(?:es)?\s+(?:a|que|de)\b|\bmenos\s+de\b|"
    r"\binferior(?:es)?\s+a\b|\bmayor(?:es)?\s+(?:a|que|de)\b|"
    r"\bsuperior(?:es)?\s+a\b|\bhasta\b|\bup\s+to\b|\bless\s+than\b|\bbelow\b)"
    r"\s*\d+(?:[.,]\d{1,3})?(?![0-9.,/])",
    re.IGNORECASE,
)

# Fronteras estrictas para evitar truncamientos ('120' -> '12') o '(HbA1c)' -> '1'
_SCALAR_VALUE_RE = re.compile(
    r"(?<![a-zA-Z0-9.,/])(\d+(?:[.,]\d{1,3})?)(?=(?:\s|$|[;:)\]*]|%|mg/dl|mmhg|[.,](?!\d)))",
    re.IGNORECASE,
)
_BP_VALUE_RE = re.compile(
    r"(?<![a-zA-Z0-9.,/])(\d{2,3})\s*/\s*(\d{2,3})(?=(?:\s|$|[;:)\]*]|mmhg|[.,](?!\d)))",
    re.IGNORECASE,
)


def _strip_accents(text: str) -> str:
    """Normaliza acentos para coincidir de forma estable con reportes en español."""
    normalized = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in normalized if not unicodedata.combining(ch))


def _format_number(raw: str) -> int | float:
    """Convierte cadenas con punto o coma decimal a int si es entero o float redondeado."""
    value = round(float(raw.replace(",", ".")), 2)
    return int(value) if value.is_integer() else value


def _strip_reference_ranges(text: str) -> str:
    """Elimina fechas y rangos/cotas de referencia ('70 - 99', '< 5.7', '< 120/80')."""
    cleaned = _DATE_RE.sub(" ", text)
    cleaned = _REF_BP_RANGE_RE.sub(" ", cleaned)
    cleaned = _REF_BP_COMP_RE.sub(" ", cleaned)
    cleaned = _REF_NUM_RANGE_RE.sub(" ", cleaned)
    cleaned = _REF_NUM_COMP_RE.sub(" ", cleaned)
    return cleaned


def _slice_biomarker_window(
    line: str,
    code: BiomarkerCode,
    match_start: int,
    match_end: int,
) -> tuple[str, str]:
    """Acota contexto de exclusión y tramo de lectura sin mezclar otro biomarcador en la línea."""
    left_bound = 0
    right_bound = len(line)
    for other_code, other_pattern in _LABEL_PATTERNS.items():
        if other_code == code:
            continue
        for other_match in other_pattern.finditer(line):
            if other_match.end() <= match_start and other_match.end() > left_bound:
                left_bound = other_match.end()
            elif other_match.start() >= match_end and other_match.start() < right_bound:
                right_bound = other_match.start()
                break
    return line[left_bound:right_bound], line[match_end:right_bound]


def parse_biomarkers_from_text(raw_text: str) -> list[ExtractedBiomarker]:
    """Extrae únicamente los 5 biomarcadores numéricos permitidos por DOC-09."""
    if not raw_text or not raw_text.strip():
        return []

    clean_text = _strip_accents(raw_text)
    extracted: dict[BiomarkerCode, ExtractedBiomarker] = {}

    for raw_line in clean_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue

        for code in BIOMARKER_ORDER:
            if code in extracted:
                continue

            label_match = _LABEL_PATTERNS[code].search(line)
            if not label_match:
                continue

            context_window, tail = _slice_biomarker_window(
                line,
                code,
                label_match.start(),
                label_match.end(),
            )
            exclusion = _EXCLUSION_PATTERNS.get(code)
            if exclusion and exclusion.search(context_window):
                continue

            candidate_text = _strip_reference_ranges(tail)

            if code == "BP":
                for bp_match in _BP_VALUE_RE.finditer(candidate_text):
                    systolic = int(bp_match.group(1))
                    diastolic = int(bp_match.group(2))
                    if 60 <= systolic <= 260 and 40 <= diastolic <= 160 and systolic > diastolic:
                        extracted["BP"] = ExtractedBiomarker(
                            code="BP",
                            value=f"{systolic}/{diastolic}",
                            unit="mmHg",
                        )
                        break
                continue

            min_val, max_val, unit = _NUMERIC_BOUNDS[code]
            for num_match in _SCALAR_VALUE_RE.finditer(candidate_text):
                numeric = _format_number(num_match.group(1))
                if min_val <= float(numeric) <= max_val:
                    extracted[code] = ExtractedBiomarker(code=code, value=numeric, unit=unit)
                    break

    return [extracted[code] for code in BIOMARKER_ORDER if code in extracted]
