"""Pruebas de contrato con core-api (PR #24: AiRagBiomarkerExtractor y BiomarkerReading)."""

import io

from fastapi.testclient import TestClient
from PIL import Image
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

from app.core.config import Settings
from app.main import create_app
from app.predictor.thresholds import classify_biomarker

# Unidades exactas exigidas por services/core-api/src/modules/exams/domain/biomarkerDefinitions.ts
CORE_API_UNITS = {
    "GLUCOSE": "mg/dL",
    "HBA1C": "%",
    "TRIGLYCERIDES": "mg/dL",
    "CREATININE": "mg/dL",
    "BP": "mmHg",
}


def _pdf_bytes(lines: list[str]) -> bytes:
    buf = io.BytesIO()
    pdf = canvas.Canvas(buf, pagesize=letter)
    y = 750
    for line in lines:
        pdf.drawString(50, y, line)
        y -= 20
    pdf.save()
    return buf.getvalue()


def test_core_api_neutral_pdf_upload_matches_biomarker_reading_constraints() -> None:
    """Valida que el upload neutro 'exam.pdf' de core-api cumpla 100 % con BiomarkerReading.ts."""
    client = TestClient(create_app(Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=True)))
    pdf_content = _pdf_bytes(
        [
            "Glucosa: 99.5 mg/dL",
            "HbA1c: 5.6 %",
            "Trigliceridos: 145 mg/dL",
            "Presion arterial: 118/76 mmHg",
            "Creatinina: 0.9 mg/dL",
        ]
    )
    response = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("exam.pdf", pdf_content, "application/pdf")},
    )
    assert response.status_code == 200
    biomarkers = response.json()["biomarkers"]
    assert len(biomarkers) == 5

    for item in biomarkers:
        code = item["code"]
        assert code in CORE_API_UNITS
        assert item["unit"] == CORE_API_UNITS[code]
        if code == "BP":
            sys_v, dia_v = (int(p) for p in item["value"].split("/"))
            assert dia_v > 0 and sys_v > dia_v
        else:
            assert isinstance(item["value"], (int, float))
            assert item["value"] > 0


def test_core_api_neutral_jpeg_upload_and_rejected_status_codes() -> None:
    """Valida foto ilegible ('exam.jpg' -> []) y códigos rechazados [400, 413, 415] de core-api."""
    client = TestClient(create_app(Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=True)))

    jpg_buf = io.BytesIO()
    Image.new("RGB", (32, 32), color=(255, 255, 255)).save(jpg_buf, format="JPEG")
    res_jpg = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("exam.jpg", jpg_buf.getvalue(), "image/jpeg")},
    )
    assert res_jpg.status_code == 200
    assert res_jpg.json()["biomarkers"] == []

    res_empty = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("exam.pdf", b"", "application/pdf")},
    )
    assert res_empty.status_code == 400

    res_spoof = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("exam.pdf", b"plain-text", "application/pdf")},
    )
    assert res_spoof.status_code == 415

    res_corrupted_pdf = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("exam.pdf", b"%PDF-1.4\ncorrupted-binary-body", "application/pdf")},
    )
    assert res_corrupted_pdf.status_code == 415


def test_glucose_decimal_threshold_parity_with_core_api() -> None:
    """Confirma paridad decimal con core-api (70 <= glucosa < 100 es OPTIMAL)."""
    assert classify_biomarker("GLUCOSE", 99.5) == "OPTIMAL"
    assert classify_biomarker("GLUCOSE", 99.9) == "OPTIMAL"
    assert classify_biomarker("GLUCOSE", 100.0) == "ATTENTION"
