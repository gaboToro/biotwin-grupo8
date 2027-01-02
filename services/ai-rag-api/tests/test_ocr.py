"""Pruebas unitarias e integración HTTP del motor OCR (AI-02 / DOC-09)."""

import io
import json

import pytest
from fastapi.testclient import TestClient
from PIL import Image, PngImagePlugin
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

from app.core.config import Settings
from app.main import create_app
from app.ocr.parser import parse_biomarkers_from_text


def _build_lab_pdf(lines: list[str]) -> bytes:
    """Genera un PDF clínico real en memoria con reportlab sin crear archivos en disco."""
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=letter)
    y = 750
    for line in lines:
        pdf.drawString(50, y, line)
        y -= 22
    pdf.save()
    return buffer.getvalue()


def _build_png(*, embedded_text: str | None = None) -> bytes:
    """Genera una imagen PNG válida en memoria."""
    buffer = io.BytesIO()
    img = Image.new("RGB", (64, 64), color=(240, 248, 245))
    pnginfo = PngImagePlugin.PngInfo()
    if embedded_text:
        pnginfo.add_text("lab_ocr", embedded_text)
    img.save(buffer, format="PNG", pnginfo=pnginfo)
    return buffer.getvalue()


def test_parse_biomarkers_handles_spanish_decimals_and_ignores_pii() -> None:
    """Extrae los 5 biomarcadores con comas decimales sin conservar ningún dato personal."""
    text = """
    CLÍNICA CENTRAL — REPORTE DE LABORATORIO
    Paciente: María Castro
    Cédula: 1724589103
    Correo: maria.castro@salud.ec
    Triglicéridos: 212 mg/dL
    Hemoglobina glicosilada (HbA1c): 6,1 %
    Glucosa en ayunas: 114 mg/dL
    Presión arterial: 118/76 mmHg
    Creatinina sérica: 0,9 mg/dL
    """
    results = parse_biomarkers_from_text(text)
    by_code = {item.code: item for item in results}

    assert list(by_code.keys()) == ["TRIGLYCERIDES", "HBA1C", "GLUCOSE", "BP", "CREATININE"]
    assert by_code["TRIGLYCERIDES"].value == 212
    assert by_code["HBA1C"].value == 6.1
    assert by_code["GLUCOSE"].value == 114
    assert by_code["BP"].value == "118/76"
    assert by_code["CREATININE"].value == 0.9


def test_extract_biomarkers_pdf_endpoint_returns_doc09_contract_without_pii() -> None:
    """Valida lectura real con pdfplumber sobre PDF y confirma 0 PII en la respuesta."""
    pdf_bytes = _build_lab_pdf(
        [
            "Paciente: Maria Castro | Cedula: 1724589103 | maria.castro@salud.ec",
            "Trigliceridos: 212 mg/dL",
            "HbA1c: 6.1 %",
            "Glucosa en ayunas: 114 mg/dL",
            "Presion arterial: 118/76 mmHg",
            "Creatinina serica: 0.9 mg/dL",
        ]
    )
    client = TestClient(create_app(Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=True)))
    response = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("Laboratorio_Sangre_14nov.pdf", pdf_bytes, "application/pdf")},
    )

    assert response.status_code == 200
    body_text = json.dumps(response.json(), ensure_ascii=False)
    assert "Maria" not in body_text
    assert "1724589103" not in body_text
    assert "maria.castro" not in body_text

    assert response.json() == {
        "biomarkers": [
            {"code": "TRIGLYCERIDES", "value": 212, "unit": "mg/dL"},
            {"code": "HBA1C", "value": 6.1, "unit": "%"},
            {"code": "GLUCOSE", "value": 114, "unit": "mg/dL"},
            {"code": "BP", "value": "118/76", "unit": "mmHg"},
            {"code": "CREATININE", "value": 0.9, "unit": "mg/dL"},
        ]
    }


def test_extract_biomarkers_rejects_empty_oversized_and_spoofed_files() -> None:
    """Verifica rechazo estricto de archivos vacíos (400), >5 MB (413) y MIME falso (415)."""
    client = TestClient(create_app(Settings(_env_file=None, MAX_UPLOAD_SIZE_MB=5)))

    empty_res = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("vacio.pdf", b"", "application/pdf")},
    )
    assert empty_res.status_code == 400

    huge_bytes = b"%PDF-" + (b"0" * (5 * 1024 * 1024 + 10))
    huge_res = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("gigante.pdf", huge_bytes, "application/pdf")},
    )
    assert huge_res.status_code == 413

    bad_mime_res = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("notas.txt", b"Glucosa: 110", "text/plain")},
    )
    assert bad_mime_res.status_code == 415

    spoofed_res = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("falso.pdf", b"not-a-real-pdf", "application/pdf")},
    )
    assert spoofed_res.status_code == 415


def test_parse_biomarkers_ignores_reference_ranges_before_result() -> None:
    """No confunde rangos o cotas de referencia previos al resultado real del laboratorio."""
    text = """
    Glucosa 70 - 99 114
    HbA1c < 5.7 6.1
    Triglicéridos < 150 mg/dL 212 mg/dL
    Creatinina 0.6 - 1.1 0.9
    Presión arterial < 120/80 128/84
    """
    results = parse_biomarkers_from_text(text)
    by_code = {item.code: item for item in results}

    assert by_code["GLUCOSE"].value == 114
    assert by_code["HBA1C"].value == 6.1
    assert by_code["TRIGLYCERIDES"].value == 212
    assert by_code["CREATININE"].value == 0.9
    assert by_code["BP"].value == "128/84"


def test_parse_biomarkers_ignores_reference_only_and_non_matching_exams() -> None:
    """Excluye creatinina en orina, glucosa postprandial y líneas que solo traen referencia."""
    text = """
    Creatinina en orina 120
    Creatinina urinaria: 115 mg/dL
    Depuración de creatinina: 95 mL/min
    Glucosa postprandial 145
    Glucosa 2 horas post carga: 158 mg/dL
    Glucosa en ayunas: 70 - 99 mg/dL
    HbA1c < 5.7 %
    """
    assert parse_biomarkers_from_text(text) == []


def test_parse_biomarkers_keeps_valid_fasting_and_serum_when_other_tests_exist() -> None:
    """Si el PDF incluye pruebas excluidas y válidas, conserva solo ayunas y creatinina sérica."""
    text = """
    Glucosa postprandial: 162 mg/dL
    Glucosa en ayunas | 70 - 99 | 105 mg/dL
    Creatinina en orina: 120 mg/dL
    Creatinina sérica | 0.6 - 1.1 | 0.95 mg/dL
    """
    results = parse_biomarkers_from_text(text)
    by_code = {item.code: item for item in results}

    assert set(by_code.keys()) == {"GLUCOSE", "CREATININE"}
    assert by_code["GLUCOSE"].value == 105
    assert by_code["CREATININE"].value == 0.95


def test_extract_biomarkers_corrupted_pdf_returns_415() -> None:
    """Un PDF con firma %PDF- pero estructura dañada responde HTTP 415, nunca 500."""
    client = TestClient(create_app(Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=True)))
    corrupted_pdf = b"%PDF-1.4\n%%%archivo-danado-sin-xref-ni-trailer%%%"
    response = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("danado.pdf", corrupted_pdf, "application/pdf")},
    )
    assert response.status_code == 415


def test_extract_biomarkers_image_metadata_and_empty_when_unreadable() -> None:
    """Extrae imagen PNG con texto embebido y devuelve lista vacía si la foto es ilegible."""
    png_with_text = _build_png(embedded_text="Presion arterial: 122/80 mmHg\nGlucosa: 104 mg/dL")
    client = TestClient(create_app(Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=True)))

    res = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("control.png", png_with_text, "image/png")},
    )
    assert res.status_code == 200
    assert res.json()["biomarkers"] == [
        {"code": "GLUCOSE", "value": 104, "unit": "mg/dL"},
        {"code": "BP", "value": "122/80", "unit": "mmHg"},
    ]

    blank_png = _build_png()
    unreadable_res = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("Foto_control_presion.png", blank_png, "image/png")},
    )
    assert unreadable_res.status_code == 200
    assert unreadable_res.json()["biomarkers"] == []

    no_fallback_client = TestClient(
        create_app(Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=False))
    )
    empty_res = no_fallback_client.post(
        "/internal/extract-biomarkers",
        files={"file": ("Foto_control_presion.png", blank_png, "image/png")},
    )
    assert empty_res.status_code == 200
    assert empty_res.json()["biomarkers"] == []


def test_extract_biomarkers_uses_gemini_vision_when_key_present(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Cuando GEMINI_API_KEY está presente en una imagen sin texto, delega en Gemini Vision."""
    blank_png = _build_png()

    def _fake_gemini(content: bytes, mime_type: str, api_key: str) -> list[dict]:
        assert mime_type == "image/png"
        assert api_key == "test-key"
        return parse_biomarkers_from_text("Glucosa: 98 mg/dL\nCreatinina: 0.85 mg/dL")

    monkeypatch.setattr("app.ocr.extractor.extract_biomarkers_via_gemini", _fake_gemini)
    client = TestClient(
        create_app(
            Settings(
                _env_file=None,
                GEMINI_API_KEY="test-key",
                ENABLE_TEMPLATE_FALLBACK=False,
            )
        )
    )
    res = client.post(
        "/internal/extract-biomarkers",
        files={"file": ("examen_foto.png", blank_png, "image/png")},
    )
    assert res.status_code == 200
    assert res.json()["biomarkers"] == [
        {"code": "GLUCOSE", "value": 98, "unit": "mg/dL"},
        {"code": "CREATININE", "value": 0.85, "unit": "mg/dL"},
    ]
