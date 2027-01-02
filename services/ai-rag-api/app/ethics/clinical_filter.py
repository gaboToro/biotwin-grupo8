"""Filtro Clínico Ético determinista de BioTwin (DOC-05 / ADR-07).

Garantías obligatorias:
1. BioTwin jamás diagnostica enfermedades ni receta/modifica medicamentos.
2. Ante cualquier valor o proyección crítica (HIGH), fuerza requiresDoctor=True
   y emite la alerta obligatoria de agendar cita con un médico profesional.
3. Aplica la Ley de Miller limitando recomendaciones a máximo 3 hábitos claros.
"""

import re
import unicodedata

from app.core.schemas import BodyZoneSummary, HabitRecommendation
from app.predictor.engine import ZoneEvaluation

_FORBIDDEN_DIAGNOSIS_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\b(tienes|padeces|sufres\s+de)\s+(diabetes|hipertension|insuficiencia|enfermedad)"),
    re.compile(r"\bdiagnostico\s+(de|confirmado|positivo)"),
    re.compile(r"\b(eres|estas)\s+(diabetico|diabetica|hipertenso|hipertensa)"),
)

_FORBIDDEN_MEDICATION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\b(te\s+receto|recetar|prescribo|prescribir|automedic)"),
    re.compile(r"\b(toma|consumir|administra|inyecta)\s+\d*\s*(mg|ml|pastilla|tableta|capsula)"),
    re.compile(r"\b(aumenta|reduce|suspende|cambia)\s+(la\s+dosis|tu\s+medicacion|el\s+medicamento)"),
    re.compile(
        r"\b(metformina|insulina|losartan|atorvastatina|simvastatina|enalapril|"
        r"amlodipino|glibenclamida|furosemida|ibuprofeno|aspirina)\b"
    ),
)

MANDATORY_DOCTOR_ALERT = (
    "Alerta clínica: se detectaron valores o tendencias fuera de rango seguro. "
    "Agenda una cita con un médico profesional para evaluación. "
    "BioTwin es preventivo y no reemplaza consulta médica ni receta medicamentos."
)

ATTENTION_ETHICAL_ALERT = (
    "Riesgo preventivo leve. BioTwin no diagnostica ni receta medicamentos; "
    "si algún valor sale de rango seguro, agenda cita médica."
)

_LOW_GLUCOSE_UNSAFE_HABIT_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\breduc\w*\s+azucar"),
    re.compile(r"\bbajar\s+(?:tu\s+)?azucar"),
    re.compile(r"\bbebidas\s+dulces\b"),
)

SAFE_LOW_GLUCOSE_HABIT = HabitRecommendation(
    title="Agenda control médico prioritario",
    detail="Comparte este resultado de glucosa baja con un médico para evaluación segura.",
)

OPTIMAL_ETHICAL_ALERT = (
    "Valores dentro de meta preventiva. Continúa con tus hábitos y controles médicos regulares."
)

SAFE_FALLBACK_SUMMARY = (
    "Tus indicadores requieren seguimiento preventivo con hábitos diarios saludables "
    "y control médico periódico."
)

SAFE_FALLBACK_HABIT = HabitRecommendation(
    title="Mantén caminatas diarias y buena hidratación",
    detail="Caminar hacia la meta de 8,000 pasos y priorizar agua pura apoya tu bienestar general.",
)


def _normalize_text(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    ascii_like = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return ascii_like.lower()


def contains_forbidden_clinical_claims(text: str) -> bool:
    """Detecta si un texto intenta diagnosticar o recetar/modificar medicamentos."""
    normalized = _normalize_text(text)
    for pattern in (*_FORBIDDEN_DIAGNOSIS_PATTERNS, *_FORBIDDEN_MEDICATION_PATTERNS):
        if pattern.search(normalized):
            return True
    return False


def sanitize_clinical_text(text: str, fallback: str) -> str:
    """Reemplaza determinísticamente cualquier frase clínica insegura por texto seguro."""
    cleaned = text.strip()
    if not cleaned or contains_forbidden_clinical_claims(cleaned):
        return fallback
    return cleaned


def _is_unsafe_for_low_glucose(text: str) -> bool:
    normalized = _normalize_text(text)
    return any(pattern.search(normalized) for pattern in _LOW_GLUCOSE_UNSAFE_HABIT_PATTERNS)


def apply_ethical_clinical_filter(
    candidate: BodyZoneSummary,
    evaluation: ZoneEvaluation,
) -> BodyZoneSummary:
    """Aplica el Filtro Clínico Ético obligatorio sobre una zona corporal."""
    safe_summary = sanitize_clinical_text(candidate.summary, SAFE_FALLBACK_SUMMARY)
    has_low_glucose = "GLUCOSE" in evaluation.low_critical_codes

    safe_habits: list[HabitRecommendation] = []
    for habit in candidate.habits[:3]:
        if contains_forbidden_clinical_claims(habit.title) or contains_forbidden_clinical_claims(
            habit.detail
        ):
            continue
        if has_low_glucose and (
            _is_unsafe_for_low_glucose(habit.title) or _is_unsafe_for_low_glucose(habit.detail)
        ):
            continue
        safe_habits.append(
            HabitRecommendation(
                title=habit.title.strip(),
                detail=habit.detail.strip(),
            )
        )

    if not safe_habits:
        safe_habits = [SAFE_LOW_GLUCOSE_HABIT if has_low_glucose else SAFE_FALLBACK_HABIT]

    # Escalamiento determinista obligatorio ante riesgo alto o proyección crítica (DOC-05)
    must_refer_doctor = bool(
        evaluation.status == "HIGH"
        or evaluation.requires_doctor_signal
        or evaluation.projected_high_codes
        or candidate.status == "HIGH"
        or candidate.requires_doctor
    )

    final_status = "HIGH" if evaluation.status == "HIGH" else candidate.status

    if must_refer_doctor:
        final_alert = MANDATORY_DOCTOR_ALERT
    elif final_status == "ATTENTION":
        final_alert = sanitize_clinical_text(candidate.ethical_alert, ATTENTION_ETHICAL_ALERT)
        if "médic" not in final_alert.lower() and "medic" not in final_alert.lower():
            final_alert = ATTENTION_ETHICAL_ALERT
    else:
        final_alert = sanitize_clinical_text(candidate.ethical_alert, OPTIMAL_ETHICAL_ALERT)

    return BodyZoneSummary(
        zone=evaluation.zone,
        label=evaluation.label,
        status=final_status,
        summary=safe_summary,
        habits=safe_habits,
        ethicalAlert=final_alert,
        requiresDoctor=must_refer_doctor,
    )
