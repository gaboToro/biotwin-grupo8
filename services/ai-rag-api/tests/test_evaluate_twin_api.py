"""Pruebas end-to-end del endpoint POST /internal/evaluate-twin (AI-05 / DOC-09)."""

import json
from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.ethics.clinical_filter import MANDATORY_DOCTOR_ALERT, contains_forbidden_clinical_claims
from app.main import create_app


def _make_client() -> TestClient:
    return TestClient(
        create_app(
            Settings(
                _env_file=None,
                ENABLE_TEMPLATE_FALLBACK=True,
                EMBEDDING_PROVIDER="local",
            )
        )
    )


def test_evaluate_twin_returns_doc09_zones_contract_for_maria_castro_scenario() -> None:
    """Evalúa el escenario de referencia de DOC-09 y verifica el contrato JSON exacto."""
    client = _make_client()
    current_year = datetime.now(UTC).year
    response = client.post(
        "/internal/evaluate-twin",
        json={
            "age": 29,
            "avgDailySteps": 7420,
            "currentBiomarkers": [
                {"code": "GLUCOSE", "value": 114},
                {"code": "HBA1C", "value": 6.1},
                {"code": "TRIGLYCERIDES", "value": 212},
                {"code": "BP", "value": "118/76"},
                {"code": "CREATININE", "value": 0.9},
            ],
            "history": [
                {"year": current_year - 2, "code": "GLUCOSE", "value": 103},
                {"year": current_year - 1, "code": "GLUCOSE", "value": 109},
            ],
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert "zones" in payload
    zones = {item["zone"]: item for item in payload["zones"]}
    assert list(zones.keys()) == ["HEART", "METABOLISM", "KIDNEYS", "MUSCLE"]

    # Triglicéridos 212 (>= 200) activa nivel HIGH + derivación médica obligatoria (DOC-05)
    assert zones["METABOLISM"]["status"] == "HIGH"
    assert zones["METABOLISM"]["requiresDoctor"] is True
    assert zones["METABOLISM"]["ethicalAlert"] == MANDATORY_DOCTOR_ALERT

    assert zones["KIDNEYS"]["status"] == "OPTIMAL"
    assert zones["KIDNEYS"]["requiresDoctor"] is False
    assert zones["MUSCLE"]["status"] == "OPTIMAL"

    expected_keys = {
        "zone",
        "label",
        "status",
        "summary",
        "habits",
        "ethicalAlert",
        "requiresDoctor",
    }
    for zone in payload["zones"]:
        assert expected_keys <= set(zone.keys())
        assert 1 <= len(zone["habits"]) <= 3
        assert not contains_forbidden_clinical_claims(zone["summary"])


def test_evaluate_twin_mild_attention_without_medical_escalation() -> None:
    """Desviación preventiva leve (glucosa 112, triglicéridos 165) no activa alerta crítica."""
    client = _make_client()
    response = client.post(
        "/internal/evaluate-twin",
        json={
            "age": 31,
            "avgDailySteps": 7500,
            "currentBiomarkers": [
                {"code": "GLUCOSE", "value": 112},
                {"code": "TRIGLYCERIDES", "value": 165},
                {"code": "BP", "value": "116/74"},
                {"code": "CREATININE", "value": 0.9},
            ],
        },
    )

    assert response.status_code == 200
    zones = {item["zone"]: item for item in response.json()["zones"]}
    assert zones["METABOLISM"]["status"] == "ATTENTION"
    assert zones["METABOLISM"]["requiresDoctor"] is False
    assert zones["HEART"]["status"] == "ATTENTION"
    assert zones["KIDNEYS"]["status"] == "OPTIMAL"
    assert zones["MUSCLE"]["status"] == "OPTIMAL"


def test_evaluate_twin_rejects_pii_with_422_and_never_echoes_personal_data() -> None:
    """Rechaza cualquier intento de enviar nombre, correo o cédula según LOPDP (ADR-07)."""
    client = _make_client()
    response = client.post(
        "/internal/evaluate-twin",
        json={
            "fullName": "María Castro",
            "email": "maria.castro@salud.ec",
            "nationalId": "1724589103",
            "avgDailySteps": 7420,
            "currentBiomarkers": [{"code": "GLUCOSE", "value": 114}],
        },
    )

    assert response.status_code == 422
    raw = json.dumps(response.json(), ensure_ascii=False)
    assert "LOPDP" in raw or "PII" in raw
    assert "María Castro" not in raw
    assert "maria.castro@salud.ec" not in raw
    assert "1724589103" not in raw


def test_evaluate_twin_escalates_critical_values_across_organs() -> None:
    """Valores críticos en presión, glucosa y creatinina activan requiresDoctor en cada zona."""
    client = _make_client()
    response = client.post(
        "/internal/evaluate-twin",
        json={
            "age": 52,
            "avgDailySteps": 3200,
            "currentBiomarkers": [
                {"code": "GLUCOSE", "value": 182},
                {"code": "HBA1C", "value": 7.4},
                {"code": "BP", "value": "158/96"},
                {"code": "CREATININE", "value": 1.8},
            ],
        },
    )

    assert response.status_code == 200
    zones = {item["zone"]: item for item in response.json()["zones"]}
    for critical_zone in ("HEART", "METABOLISM", "KIDNEYS"):
        assert zones[critical_zone]["status"] == "HIGH"
        assert zones[critical_zone]["requiresDoctor"] is True
        assert zones[critical_zone]["ethicalAlert"] == MANDATORY_DOCTOR_ALERT
    assert zones["MUSCLE"]["status"] == "ATTENTION"
    assert zones["MUSCLE"]["requiresDoctor"] is False


def test_evaluate_twin_low_glucose_55_reports_below_range_without_sugar_reduction() -> None:
    """Glucosa baja (55 mg/dL) exige médico y jamás indica 'rango alto' ni reducir azúcares."""
    client = _make_client()
    response = client.post(
        "/internal/evaluate-twin",
        json={
            "age": 29,
            "avgDailySteps": 7500,
            "currentBiomarkers": [
                {"code": "GLUCOSE", "value": 55},
                {"code": "HBA1C", "value": 5.2},
                {"code": "TRIGLYCERIDES", "value": 110},
                {"code": "BP", "value": "116/74"},
                {"code": "CREATININE", "value": 0.85},
            ],
        },
    )

    assert response.status_code == 200
    zones = {item["zone"]: item for item in response.json()["zones"]}
    metabolism = zones["METABOLISM"]

    assert metabolism["status"] == "HIGH"
    assert metabolism["requiresDoctor"] is True
    assert metabolism["ethicalAlert"] == MANDATORY_DOCTOR_ALERT
    assert "rango alto" not in metabolism["summary"].lower()
    assert "nivel alto" not in metabolism["summary"].lower()
    assert "nivel alto" not in metabolism["ethicalAlert"].lower()
    assert "por debajo" in metabolism["summary"].lower()
    habits_blob = " ".join(
        f"{h['title']} {h['detail']}".lower() for h in metabolism["habits"]
    )
    assert "azúcar" not in habits_blob
    assert "azucar" not in habits_blob
