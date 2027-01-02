"""Pruebas del Filtro Clínico Ético y guardia anti-PII LOPDP (AI-03 / ADR-07)."""

import pytest

from app.core.schemas import BodyZoneSummary, HabitRecommendation
from app.ethics.clinical_filter import (
    MANDATORY_DOCTOR_ALERT,
    SAFE_FALLBACK_HABIT,
    SAFE_FALLBACK_SUMMARY,
    apply_ethical_clinical_filter,
    contains_forbidden_clinical_claims,
)
from app.ethics.pii_guard import PiiViolationError, assert_no_pii
from app.predictor.engine import ZoneEvaluation


def test_pii_guard_accepts_clean_anonymized_payload() -> None:
    """Permite payloads estrictamente numéricos y anonimizados según DOC-09."""
    payload = {
        "age": 29,
        "avgDailySteps": 7420,
        "currentBiomarkers": [
            {"code": "GLUCOSE", "value": 114},
            {"code": "BP", "value": "118/76"},
        ],
        "history": [{"year": 2025, "code": "GLUCOSE", "value": 109}],
    }
    assert_no_pii(payload)


@pytest.mark.parametrize(
    "bad_payload",
    [
        {"fullName": "María Castro", "avgDailySteps": 7000},
        {"email": "maria.castro@salud.ec", "currentBiomarkers": []},
        {"nationalId": "1724589103", "currentBiomarkers": []},
        {"nested": {"cedula": "1724589103"}},
        {"notes": "Contacto maria.castro@salud.ec"},
        {"notes": "Paciente 1724589103"},
    ],
)
def test_pii_guard_rejects_any_personal_data(bad_payload: dict) -> None:
    """Rechaza claves o valores con nombre, correo o cédula sin filtrar el valor sensible."""
    with pytest.raises(PiiViolationError) as exc_info:
        assert_no_pii(bad_payload)

    error_message = str(exc_info.value)
    assert "María Castro" not in error_message
    assert "maria.castro@salud.ec" not in error_message
    assert "1724589103" not in error_message


@pytest.mark.parametrize(
    "unsafe_text",
    [
        "Tienes diabetes tipo 2 confirmada.",
        "Diagnóstico confirmado de hipertensión arterial.",
        "Te receto metformina de 850 mg después del almuerzo.",
        "Toma 500 mg de ibuprofeno cada 8 horas.",
        "Suspende tu medicación actual esta semana.",
    ],
)
def test_clinical_filter_detects_diagnosis_and_prescriptions(unsafe_text: str) -> None:
    """Bloquea diagnósticos definitivos y prescripción/ajuste de medicamentos."""
    assert contains_forbidden_clinical_claims(unsafe_text) is True


def test_ethical_filter_forces_requires_doctor_on_high_values() -> None:
    """Ante valores HIGH, fuerza requiresDoctor=True aunque el candidato indique False."""
    evaluation = ZoneEvaluation(
        zone="METABOLISM",
        label="Metabolismo",
        status="HIGH",
        high_codes=("GLUCOSE",),
        requires_doctor_signal=True,
    )
    candidate = BodyZoneSummary(
        zone="METABOLISM",
        label="Metabolismo",
        status="ATTENTION",
        summary="Tu glucosa en ayunas salió en rango alto.",
        habits=[
            HabitRecommendation(
                title="Agenda control médico",
                detail="Lleva este resultado a tu médico de cabecera.",
            )
        ],
        ethicalAlert="Todo tranquilo.",
        requiresDoctor=False,
    )

    filtered = apply_ethical_clinical_filter(candidate, evaluation)
    assert filtered.status == "HIGH"
    assert filtered.requires_doctor is True
    assert filtered.ethical_alert == MANDATORY_DOCTOR_ALERT


def test_ethical_filter_sanitizes_unsafe_llm_output_and_enforces_millers_law() -> None:
    """Sanea resúmenes/hábitos con diagnósticos o fármacos y limita a máximo 3 hábitos."""
    evaluation = ZoneEvaluation(
        zone="HEART",
        label="Corazón",
        status="ATTENTION",
        attention_codes=("BP",),
        requires_doctor_signal=False,
    )
    candidate = BodyZoneSummary(
        zone="HEART",
        label="Corazón",
        status="ATTENTION",
        summary="Tienes hipertensión. Toma losartán cada mañana.",
        habits=[
            HabitRecommendation(
                title="Toma metformina diaria",
                detail="Aumenta la dosis a 500 mg.",
            ),
            HabitRecommendation(
                title="Camina 30 minutos",
                detail="La actividad constante apoya tu presión arterial.",
            ),
            HabitRecommendation(
                title="Reduce exceso de sal",
                detail="Prefiere alimentos frescos en tus comidas diarias.",
            ),
            HabitRecommendation(
                title="Cuarto hábito extra",
                detail="No debe aparecer por la Ley de Miller.",
            ),
        ],
        ethicalAlert="Sin novedades.",
        requiresDoctor=False,
    )

    filtered = apply_ethical_clinical_filter(candidate, evaluation)
    assert filtered.summary == SAFE_FALLBACK_SUMMARY
    assert len(filtered.habits) == 2
    assert all(not contains_forbidden_clinical_claims(h.title) for h in filtered.habits)
    assert "cita médica" in filtered.ethical_alert.lower()


def test_ethical_filter_provides_safe_fallback_habit_when_all_habits_blocked() -> None:
    """Si todos los hábitos sugeridos son inseguros, sustituye por el hábito seguro base."""
    evaluation = ZoneEvaluation(
        zone="KIDNEYS",
        label="Riñones",
        status="OPTIMAL",
    )
    candidate = BodyZoneSummary(
        zone="KIDNEYS",
        label="Riñones",
        status="OPTIMAL",
        summary="Tu creatinina está dentro del rango meta.",
        habits=[
            HabitRecommendation(
                title="Toma furosemida",
                detail="Prescribir diuréticos sin receta.",
            )
        ],
        ethicalAlert="Valores óptimos.",
        requiresDoctor=False,
    )

    filtered = apply_ethical_clinical_filter(candidate, evaluation)
    assert filtered.habits == [SAFE_FALLBACK_HABIT]


def test_ethical_filter_blocks_sugar_reduction_advice_for_low_glucose() -> None:
    """Para glucosa baja (< 70), el filtro bloquea consejos de reducir azúcares."""
    evaluation = ZoneEvaluation(
        zone="METABOLISM",
        label="Metabolismo",
        status="HIGH",
        high_codes=("GLUCOSE",),
        low_critical_codes=("GLUCOSE",),
        requires_doctor_signal=True,
    )
    candidate = BodyZoneSummary(
        zone="METABOLISM",
        label="Metabolismo",
        status="HIGH",
        summary="Tu glucosa salió por debajo del rango seguro.",
        habits=[
            HabitRecommendation(
                title="Reduce azúcares añadidos",
                detail="Cambia las bebidas dulces por agua para bajar tu azúcar.",
            )
        ],
        ethicalAlert=MANDATORY_DOCTOR_ALERT,
        requiresDoctor=True,
    )

    filtered = apply_ethical_clinical_filter(candidate, evaluation)
    assert filtered.requires_doctor is True
    assert "nivel alto" not in filtered.ethical_alert.lower()
    assert all(
        "azúcar" not in h.title.lower() and "azucar" not in h.title.lower()
        for h in filtered.habits
    )
