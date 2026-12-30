"""Pruebas unitarias de configuración, contratos base y endpoint /health (AI-01)."""

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.schemas import BodyZoneSummary, EvaluateTwinRequest, ExtractedBiomarker
from app.main import create_app


def test_settings_defaults_align_with_env_example() -> None:
    """Valida que la configuración por defecto coincida con .env.example y ADR-07."""
    settings = Settings(_env_file=None)
    assert settings.port == 8000
    assert settings.max_upload_size_mb == 5
    assert settings.max_upload_size_bytes == 5 * 1024 * 1024
    assert settings.allowed_upload_mimes == (
        "application/pdf",
        "image/jpeg",
        "image/png",
    )
    assert settings.enable_template_fallback is True
    assert settings.embedding_dim == 384
    assert settings.has_gemini_api_key is False


def test_settings_masks_gemini_key_and_rejects_bad_db_url() -> None:
    """Verifica que GEMINI_API_KEY quede protegido y DATABASE_URL valide protocolo."""
    settings = Settings(_env_file=None, GEMINI_API_KEY="fake-secret-value")
    assert settings.has_gemini_api_key is True
    assert "fake-secret-value" not in repr(settings)

    with pytest.raises(ValueError, match="DATABASE_URL"):
        Settings(_env_file=None, DATABASE_URL="mysql://user:pass@localhost:3306/db")


def test_health_endpoint_ok_with_fallback_when_db_offline(monkeypatch: pytest.MonkeyPatch) -> None:
    """Cuando PostgreSQL está caído pero fallback está activo, /health responde 200 ok."""
    monkeypatch.setattr(
        "app.main.ping_database",
        lambda _cfg: {"connected": False, "pgvector": False},
    )
    client = TestClient(create_app(Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=True)))
    response = client.get("/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "biotwin-ai-rag-api"
    assert payload["databaseConnected"] is False
    assert payload["pgvectorReady"] is False
    assert payload["templateFallbackEnabled"] is True


def test_health_endpoint_degraded_when_db_offline_and_fallback_disabled(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Sin BD ni fallback habilitado, /health marca el servicio como degraded."""
    monkeypatch.setattr(
        "app.main.ping_database",
        lambda _cfg: {"connected": False, "pgvector": False},
    )
    client = TestClient(create_app(Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=False)))
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "degraded"


def test_doc09_schemas_serialize_camel_case_and_reject_extra_fields() -> None:
    """Asegura compatibilidad JSON camelCase con DOC-09 y rechazo de campos extra."""
    req = EvaluateTwinRequest.model_validate(
        {
            "age": 29,
            "avgDailySteps": 7420,
            "currentBiomarkers": [{"code": "GLUCOSE", "value": 114}],
            "history": [{"year": 2025, "code": "GLUCOSE", "value": 109}],
        }
    )
    assert req.avg_daily_steps == 7420

    with pytest.raises(ValueError):
        EvaluateTwinRequest.model_validate(
            {"fullName": "María Castro", "currentBiomarkers": []}
        )

    zone = BodyZoneSummary(
        zone="METABOLISM",
        label="Metabolismo",
        status="ATTENTION",
        summary="Tu azúcar salió un poco alto.",
        habits=[],
        ethicalAlert="Riesgo leve.",
        requiresDoctor=False,
    )
    dumped = zone.model_dump(by_alias=True)
    assert dumped["ethicalAlert"] == "Riesgo leve."
    assert dumped["requiresDoctor"] is False

    bio = ExtractedBiomarker(code="BP", value="118/76", unit="mmHg")
    assert bio.value == "118/76"
