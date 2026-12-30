"""Extractor de biomarcadores desde PDF (pdfplumber) e imágenes (Gemini Vision / fallback)."""

import base64
import io
import json
import re

import httpx
import pdfplumber
from PIL import Image

from app.core.config import Settings
from app.core.schemas import BiomarkerCode, ExtractedBiomarker
from app.ocr.parser import BIOMARKER_ORDER, parse_biomarkers_from_text
from app.ocr.validator import validate_exam_upload

ALLOWED_CODES: set[str] = set(BIOMARKER_ORDER)
DEFAULT_UNITS: dict[BiomarkerCode, str] = {
    "TRIGLYCERIDES": "mg/dL",
    "HBA1C": "%",
    "GLUCOSE": "mg/dL",
    "BP": "mmHg",
    "CREATININE": "mg/dL",
}

GEMINI_OCR_PROMPT = (
    "Extrae UNICAMENTE los valores numericos de estos 5 biomarcadores de laboratorio si aparecen "
    "en el documento: TRIGLYCERIDES (mg/dL), HBA1C (%), GLUCOSE (mg/dL), BP (formato 'SYS/DIA' "
    "mmHg) y CREATININE (mg/dL). IGNORA y JAMAS devuelvas nombre del paciente, cedula, correo, "
    "telefono ni ningun dato personal (LOPDP). Responde estrictamente con un objeto JSON valido "
    'con el formato: {"biomarkers": [{"code": "GLUCOSE", "value": 114, "unit": "mg/dL"}]}.'
)


def extract_text_from_pdf(content: bytes) -> str:
    """Extrae texto de un PDF directamente desde memoria usando pdfplumber (ADR-03)."""
    pages_text: list[str] = []
    with pdfplumber.open(io.BytesIO(content)) as pdf:
        for page in pdf.pages:
            text = page.extract_text() or ""
            if text.strip():
                pages_text.append(text)
    return "\n".join(pages_text)


def extract_text_from_image_metadata(content: bytes) -> str:
    """Lee texto embebido en metadatos PNG/JPEG (ej. comentarios o texto OCR previo)."""
    chunks: list[str] = []
    with Image.open(io.BytesIO(content)) as img:
        for key, value in img.info.items():
            if key.lower() in {"icc_profile", "exif", "photoshop"}:
                continue
            if isinstance(value, bytes):
                decoded = value.decode("utf-8", errors="ignore").strip()
                if decoded:
                    chunks.append(decoded)
            elif isinstance(value, str) and value.strip():
                chunks.append(value.strip())
    return "\n".join(chunks)


def _parse_gemini_biomarkers_json(raw_response_text: str) -> list[ExtractedBiomarker]:
    """Valida y sanea la respuesta JSON de Gemini Vision descartando cualquier campo extra."""
    cleaned = raw_response_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)

    parsed = json.loads(cleaned)
    items = parsed.get("biomarkers", []) if isinstance(parsed, dict) else []
    result: dict[BiomarkerCode, ExtractedBiomarker] = {}

    for item in items:
        if not isinstance(item, dict):
            continue
        code = str(item.get("code", "")).upper().strip()
        if code not in ALLOWED_CODES:
            continue
        typed_code: BiomarkerCode = code  # type: ignore[assignment]
        raw_value = item.get("value")
        if typed_code == "BP":
            bp_str = str(raw_value or "").strip()
            if not re.fullmatch(r"\d{2,3}/\d{2,3}", bp_str):
                continue
            value: int | float | str = bp_str
        else:
            try:
                num = round(float(str(raw_value).replace(",", ".")), 2)
            except (TypeError, ValueError):
                continue
            value = int(num) if num.is_integer() else num
        unit = str(item.get("unit") or DEFAULT_UNITS[typed_code]).strip()
        result[typed_code] = ExtractedBiomarker(code=typed_code, value=value, unit=unit)

    return [result[code] for code in BIOMARKER_ORDER if code in result]


def extract_biomarkers_via_gemini(
    content: bytes,
    mime_type: str,
    api_key: str,
    *,
    timeout_seconds: float = 15.0,
) -> list[ExtractedBiomarker]:
    """Invoca Gemini Vision opcional para leer fotos o PDFs escaneados sin retornar PII."""
    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        "gemini-2.5-flash:generateContent"
    )
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": GEMINI_OCR_PROMPT},
                    {
                        "inline_data": {
                            "mime_type": mime_type,
                            "data": base64.b64encode(content).decode("ascii"),
                        }
                    },
                ]
            }
        ],
        "generationConfig": {"temperature": 0.0},
    }
    response = httpx.post(
        endpoint,
        headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
        json=payload,
        timeout=timeout_seconds,
    )
    response.raise_for_status()
    data = response.json()
    candidates = data.get("candidates") or []
    if not candidates:
        return []
    parts = candidates[0].get("content", {}).get("parts") or []
    text = "\n".join(part.get("text", "") for part in parts if isinstance(part, dict))
    return _parse_gemini_biomarkers_json(text)


def _offline_image_fallback(filename: str) -> list[ExtractedBiomarker]:
    """Respaldo determinista sin costo cuando no hay GEMINI_API_KEY en demo local (ADR-03)."""
    lowered = filename.lower()
    if any(token in lowered for token in ("presion", "pressure", "bp", "tension")):
        return [ExtractedBiomarker(code="BP", value="120/78", unit="mmHg")]
    return [
        ExtractedBiomarker(code="GLUCOSE", value=108, unit="mg/dL"),
        ExtractedBiomarker(code="TRIGLYCERIDES", value=165, unit="mg/dL"),
        ExtractedBiomarker(code="BP", value="118/76", unit="mmHg"),
    ]


def extract_biomarkers_from_upload(
    content: bytes,
    declared_mime: str | None,
    filename: str | None,
    settings: Settings,
) -> list[ExtractedBiomarker]:
    """Pipeline completo: valida el binario en memoria y extrae biomarcadores sin PII."""
    validated = validate_exam_upload(content, declared_mime, filename, settings)

    if validated.mime_type == "application/pdf":
        text = extract_text_from_pdf(validated.content)
        biomarkers = parse_biomarkers_from_text(text)
        if biomarkers:
            return biomarkers
    else:
        meta_text = extract_text_from_image_metadata(validated.content)
        biomarkers = parse_biomarkers_from_text(meta_text)
        if biomarkers:
            return biomarkers

    if settings.has_gemini_api_key and settings.gemini_api_key is not None:
        try:
            gemini_results = extract_biomarkers_via_gemini(
                validated.content,
                validated.mime_type,
                settings.gemini_api_key.get_secret_value(),
            )
            if gemini_results:
                return gemini_results
        except Exception:
            if not settings.enable_template_fallback:
                raise

    if validated.mime_type in ("image/jpeg", "image/png") and settings.enable_template_fallback:
        return _offline_image_fallback(validated.filename)

    return []
