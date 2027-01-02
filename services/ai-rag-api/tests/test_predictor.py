"""Pruebas unitarias de umbrales clínicos DOC-05 y motor predictivo longitudinal (AI-03)."""

from datetime import UTC, datetime

import pytest

from app.core.schemas import BiomarkerInput, EvaluateTwinRequest, HistoryPoint
from app.predictor.engine import evaluate_biomarker_trends, evaluate_twin_zones
from app.predictor.thresholds import classify_biomarker, classify_biomarker_direction


@pytest.mark.parametrize(
    ("code", "value", "expected"),
    [
        ("GLUCOSE", 69, "HIGH"),
        ("GLUCOSE", 70, "OPTIMAL"),
        ("GLUCOSE", 99, "OPTIMAL"),
        ("GLUCOSE", 100, "ATTENTION"),
        ("GLUCOSE", 125, "ATTENTION"),
        ("GLUCOSE", 126, "HIGH"),
        ("HBA1C", 5.6, "OPTIMAL"),
        ("HBA1C", 5.7, "ATTENTION"),
        ("HBA1C", 6.4, "ATTENTION"),
        ("HBA1C", 6.5, "HIGH"),
        ("TRIGLYCERIDES", 149, "OPTIMAL"),
        ("TRIGLYCERIDES", 150, "ATTENTION"),
        ("TRIGLYCERIDES", 199, "ATTENTION"),
        ("TRIGLYCERIDES", 200, "HIGH"),
        ("BP", "118/76", "OPTIMAL"),
        ("BP", "120/78", "ATTENTION"),
        ("BP", "139/89", "ATTENTION"),
        ("BP", "140/90", "HIGH"),
        ("BP", "85/55", "HIGH"),
        ("CREATININE", 0.6, "OPTIMAL"),
        ("CREATININE", 1.1, "OPTIMAL"),
        ("CREATININE", 1.11, "ATTENTION"),
        ("CREATININE", 1.3, "ATTENTION"),
        ("CREATININE", 1.31, "HIGH"),
    ],
)
def test_clinical_thresholds_match_doc05_boundaries(
    code: str, value: float | int | str, expected: str
) -> None:
    """Verifica todos los límites exactos de clasificación de DOC-05."""
    assert classify_biomarker(code, value) == expected  # type: ignore[arg-type]


def test_longitudinal_predictor_detects_doc05_rising_glucose_trend() -> None:
    """Reproduce el ejemplo exacto de DOC-05 sin depender del año calendario actual."""
    current_year = datetime.now(UTC).year
    trends = evaluate_biomarker_trends(
        current_biomarkers=[BiomarkerInput(code="GLUCOSE", value=114)],
        history=[
            HistoryPoint(year=current_year - 3, code="GLUCOSE", value=96),
            HistoryPoint(year=current_year - 2, code="GLUCOSE", value=103),
            HistoryPoint(year=current_year - 1, code="GLUCOSE", value=109),
        ],
    )
    assert len(trends) == 1
    glucose = trends[0]
    assert glucose.status == "ATTENTION"
    assert glucose.direction == "RISING"
    assert glucose.slope_per_year > 5.0
    assert glucose.projected_next_value >= 119.0
    assert glucose.projected_high_risk is False


def test_longitudinal_predictor_supports_explicit_reference_year() -> None:
    """Permite fijar reference_year en pruebas históricas deterministas."""
    trends = evaluate_biomarker_trends(
        current_biomarkers=[BiomarkerInput(code="GLUCOSE", value=114)],
        history=[
            HistoryPoint(year=2023, code="GLUCOSE", value=96),
            HistoryPoint(year=2024, code="GLUCOSE", value=103),
            HistoryPoint(year=2025, code="GLUCOSE", value=109),
        ],
        reference_year=2026,
    )
    assert trends[0].slope_per_year > 5.0
    assert trends[0].projected_next_value >= 119.0


def test_longitudinal_predictor_flags_critical_projection_crossing_high() -> None:
    """Si la tendencia proyectada cruza >= 126 mg/dL, exige señal de derivación médica."""
    current_year = datetime.now(UTC).year
    req = EvaluateTwinRequest.model_validate(
        {
            "age": 38,
            "avgDailySteps": 4200,
            "currentBiomarkers": [{"code": "GLUCOSE", "value": 124}],
            "history": [
                {"year": current_year - 2, "code": "GLUCOSE", "value": 112},
                {"year": current_year - 1, "code": "GLUCOSE", "value": 118},
            ],
        }
    )
    zones = {z.zone: z for z in evaluate_twin_zones(req)}
    metabolism = zones["METABOLISM"]

    assert metabolism.status == "ATTENTION"
    assert "GLUCOSE" in metabolism.rising_codes
    assert "GLUCOSE" in metabolism.projected_high_codes
    assert metabolism.requires_doctor_signal is True
    assert zones["MUSCLE"].status == "ATTENTION"
    assert zones["MUSCLE"].requires_doctor_signal is False


def test_low_critical_biomarkers_report_low_direction() -> None:
    """Distingue valores críticamente bajos (< 70 glucosa, < 90/60 BP, < 0.5 creatinina)."""
    assert classify_biomarker_direction("GLUCOSE", 55) == "LOW"
    assert classify_biomarker_direction("BP", "85/55") == "LOW"
    assert classify_biomarker_direction("CREATININE", 0.4) == "LOW"
    assert classify_biomarker_direction("CREATININE", 0.55) == "LOW"
    assert classify_biomarker_direction("GLUCOSE", 140) == "HIGH"

    req = EvaluateTwinRequest.model_validate(
        {
            "age": 29,
            "avgDailySteps": 7000,
            "currentBiomarkers": [
                {"code": "GLUCOSE", "value": 55},
                {"code": "BP", "value": "85/55"},
                {"code": "CREATININE", "value": 0.4},
            ],
        }
    )
    zones = {z.zone: z for z in evaluate_twin_zones(req)}
    assert zones["METABOLISM"].low_critical_codes == ("GLUCOSE",)
    assert zones["METABOLISM"].high_critical_codes == ()
    assert zones["HEART"].low_critical_codes == ("BP",)
    assert zones["KIDNEYS"].low_critical_codes == ("CREATININE",)


def test_evaluate_twin_zones_returns_all_four_zones_for_optimal_profile() -> None:
    """Un perfil sano con 8,200 pasos marca las 4 zonas en OPTIMAL sin alerta médica."""
    req = EvaluateTwinRequest.model_validate(
        {
            "age": 27,
            "avgDailySteps": 8200,
            "currentBiomarkers": [
                {"code": "GLUCOSE", "value": 88},
                {"code": "HBA1C", "value": 5.2},
                {"code": "TRIGLYCERIDES", "value": 110},
                {"code": "BP", "value": "116/74"},
                {"code": "CREATININE", "value": 0.85},
            ],
        }
    )
    zones = evaluate_twin_zones(req)
    assert [z.zone for z in zones] == ["HEART", "METABOLISM", "KIDNEYS", "MUSCLE"]
    assert all(z.status == "OPTIMAL" for z in zones)
    assert all(z.requires_doctor_signal is False for z in zones)
