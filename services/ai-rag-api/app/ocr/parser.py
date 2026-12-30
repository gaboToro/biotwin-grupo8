"""Parser clínico determinista de texto de laboratorio hacia biomarcadores DOC-09.

Ignora intencionalmente cabeceras personales (nombre, cédula, correo, teléfono)
para cumplir el principio de minimización de datos de la LOPDP (ADR-07).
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

_PAREN_NOTE = r"(?:\s*\([^)\n]{1,30}\))?"

_NUM_PATTERNS: dict[BiomarkerCode, tuple[re.Pattern[str], float, float, str]] = {
    "TRIGLYCERIDES": (
        re.compile(
            rf"(?:trigliceridos|triglycerides|\btg\b){_PAREN_NOTE}[^\d\n]{{0,35}}"
            r"(\d{2,4}(?:[.,]\d{1,2})?)",
            re.IGNORECASE,
        ),
        20.0,
        2000.0,
        "mg/dL",
    ),
    "HBA1C": (
        re.compile(
            rf"(?:hemoglobina\s+glic(?:os)?ilada|hemoglobina\s+glucosilada|hba1c|\ba1c\b)"
            rf"{_PAREN_NOTE}[^\d\n]{{0,35}}(\d{{1,2}}(?:[.,]\d{{1,2}})?)",
            re.IGNORECASE,
        ),
        3.0,
        20.0,
        "%",
    ),
    "GLUCOSE": (
        re.compile(
            rf"(?:glucosa(?:\s+en\s+ayunas|\s+basal)?|glicemia|fasting\s+glucose|glucose)"
            rf"{_PAREN_NOTE}[^\d\n]{{0,35}}(\d{{2,3}}(?:[.,]\d{{1,2}})?)",
            re.IGNORECASE,
        ),
        30.0,
        600.0,
        "mg/dL",
    ),
    "CREATININE": (
        re.compile(
            rf"(?:creatinina(?:\s+serica)?|serum\s+creatinine|creatinine)"
            rf"{_PAREN_NOTE}[^\d\n]{{0,35}}(\d{{1,2}}(?:[.,]\d{{1,2}})?)",
            re.IGNORECASE,
        ),
        0.2,
        15.0,
        "mg/dL",
    ),
}

_BP_PATTERN = re.compile(
    rf"(?:presion\s+arterial|tension\s+arterial|blood\s+pressure|\bta\b|\bpa\b|\bbp\b)"
    rf"{_PAREN_NOTE}[^\d\n]{{0,35}}(\d{{2,3}})\s*/\s*(\d{{2,3}})",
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


def parse_biomarkers_from_text(raw_text: str) -> list[ExtractedBiomarker]:
    """Extrae únicamente los 5 biomarcadores numéricos permitidos por DOC-09."""
    if not raw_text or not raw_text.strip():
        return []

    clean_text = _strip_accents(raw_text)
    extracted: dict[BiomarkerCode, ExtractedBiomarker] = {}

    for code, (pattern, min_val, max_val, unit) in _NUM_PATTERNS.items():
        match = pattern.search(clean_text)
        if not match:
            continue
        numeric = _format_number(match.group(1))
        if min_val <= float(numeric) <= max_val:
            extracted[code] = ExtractedBiomarker(code=code, value=numeric, unit=unit)

    bp_match = _BP_PATTERN.search(clean_text)
    if bp_match:
        systolic = int(bp_match.group(1))
        diastolic = int(bp_match.group(2))
        if 60 <= systolic <= 260 and 40 <= diastolic <= 160 and systolic > diastolic:
            extracted["BP"] = ExtractedBiomarker(
                code="BP",
                value=f"{systolic}/{diastolic}",
                unit="mmHg",
            )

    return [extracted[code] for code in BIOMARKER_ORDER if code in extracted]
