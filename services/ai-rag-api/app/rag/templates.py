"""Plantillas preventivas de respaldo determinista en español (ADR-03 / DOC-05)."""

from app.core.schemas import BodyZoneId, BodyZoneSummary, HabitRecommendation, HealthStatus
from app.ethics.clinical_filter import (
    ATTENTION_ETHICAL_ALERT,
    MANDATORY_DOCTOR_ALERT,
    OPTIMAL_ETHICAL_ALERT,
)
from app.predictor.engine import ZoneEvaluation

ZoneTemplate = tuple[str, tuple[tuple[str, str], ...], str]

FALLBACK_TEMPLATES: dict[tuple[BodyZoneId, HealthStatus], ZoneTemplate] = {
    (
        "HEART",
        "OPTIMAL",
    ): (
        "Tu presión arterial y salud cardiovascular se mantienen dentro del rango saludable.",
        (
            (
                "Mantén tus caminatas diarias",
                "Sostener entre 6,000 y 8,000 pasos protege tu salud cardiovascular.",
            ),
            (
                "Cuida tu descanso nocturno",
                "Dormir entre 7 y 8 horas ayuda a conservar una presión arterial estable.",
            ),
        ),
        OPTIMAL_ETHICAL_ALERT,
    ),
    (
        "HEART",
        "ATTENTION",
    ): (
        "Tu presión arterial o grasas muestran una elevación leve que conviene atender a tiempo.",
        (
            (
                "Camina 30 minutos diarios",
                "Alcanzar 8,000 pasos al día se asocia con menor riesgo cardiovascular.",
            ),
            (
                "Modera el exceso de sal y ultraprocesados",
                "Priorizar comidas frescas apoya una presión más equilibrada.",
            ),
        ),
        ATTENTION_ETHICAL_ALERT,
    ),
    (
        "HEART",
        "HIGH",
    ): (
        "Se registraron valores cardiovasculares en nivel alto que requieren revisión profesional.",
        (
            (
                "Agenda una cita médica prioritaria",
                "Comparte tu reporte de presión y triglicéridos con un médico profesional.",
            ),
            (
                "Evita esfuerzos intensos sin evaluación",
                "Mantén un registro tranquilo de tus mediciones hasta la consulta.",
            ),
        ),
        MANDATORY_DOCTOR_ALERT,
    ),
    (
        "METABOLISM",
        "OPTIMAL",
    ): (
        "Tu azúcar y grasas en sangre se encuentran dentro de los rangos meta saludables.",
        (
            (
                "Conserva tu ritmo de pasos diarios",
                "Mantener actividad física regular estabiliza tu metabolismo día a día.",
            ),
            (
                "Prioriza agua pura en tus comidas",
                "Evitar bebidas azucaradas ayuda a conservar tu glucosa en meta.",
            ),
        ),
        OPTIMAL_ETHICAL_ALERT,
    ),
    (
        "METABOLISM",
        "ATTENTION",
    ): (
        "Tu azúcar o grasas salieron un poco altos. Estos hábitos ayudan a mejorarlos:",
        (
            (
                "Camina 8,000 pasos al día",
                "Ayuda a bajar tu azúcar y grasas en unos 3 meses de constancia.",
            ),
            (
                "Cambia las bebidas dulces por agua",
                "Hábito preventivo efectivo en perfiles metabólicos similares al tuyo.",
            ),
        ),
        ATTENTION_ETHICAL_ALERT,
    ),
    (
        "METABOLISM",
        "HIGH",
    ): (
        "Tus indicadores metabólicos están en rango alto y requieren acompañamiento médico.",
        (
            (
                "Agenda control con tu médico",
                "Lleva tus exámenes recientes de glucosa, HbA1c y triglicéridos a consulta.",
            ),
            (
                "Reduce azúcares añadidos mientras acudes a cita",
                "Prioriza agua y comidas balanceadas como apoyo preventivo.",
            ),
        ),
        MANDATORY_DOCTOR_ALERT,
    ),
    (
        "KIDNEYS",
        "OPTIMAL",
    ): (
        "Tu nivel de creatinina refleja una función renal dentro del rango esperado.",
        (
            (
                "Hidratación constante con agua pura",
                "Tomar agua distribuida durante el día favorece el equilibrio renal.",
            ),
        ),
        OPTIMAL_ETHICAL_ALERT,
    ),
    (
        "KIDNEYS",
        "ATTENTION",
    ): (
        "Tu creatinina salió ligeramente por encima de la meta y merece seguimiento preventivo.",
        (
            (
                "Prioriza hidratación diaria con agua",
                "Evita bebidas azucaradas o energéticas y mantén un buen consumo de agua.",
            ),
            (
                "Modera el consumo de sodio",
                "Reducir sal añadida disminuye la carga de filtración renal.",
            ),
        ),
        ATTENTION_ETHICAL_ALERT,
    ),
    (
        "KIDNEYS",
        "HIGH",
    ): (
        "Tu nivel de creatinina se encuentra en rango alto y necesita evaluación médica pronta.",
        (
            (
                "Agenda cita con un profesional de salud",
                "Un médico debe valorar tu función renal y solicitar exámenes complementarios.",
            ),
        ),
        MANDATORY_DOCTOR_ALERT,
    ),
    (
        "MUSCLE",
        "OPTIMAL",
    ): (
        "Tu nivel de actividad diaria mantiene tu sistema muscular activo y protegido.",
        (
            (
                "Constancia en tu racha semanal",
                "Completar al menos 5 días de caminata conserva tu fuerza y masa muscular.",
            ),
        ),
        OPTIMAL_ETHICAL_ALERT,
    ),
    (
        "MUSCLE",
        "ATTENTION",
    ): (
        "Tus pasos diarios están por debajo de la meta preventiva de 8,000 pasos.",
        (
            (
                "Suma bloques cortos de caminata",
                "Caminar 10 a 15 minutos después de cada comida ayuda a acercarte a la meta.",
            ),
            (
                "Incluye pausas activas cada 2 horas",
                "Levantarte y estirarte activa tus músculos y mejora tu energía diaria.",
            ),
        ),
        ATTENTION_ETHICAL_ALERT,
    ),
    (
        "MUSCLE",
        "HIGH",
    ): (
        "Conviene revisar tu capacidad física con un profesional antes de aumentar intensidad.",
        (
            (
                "Consulta médica preventiva",
                "Define un plan progresivo y seguro de actividad física junto a un profesional.",
            ),
        ),
        MANDATORY_DOCTOR_ALERT,
    ),
}


def _build_low_value_template(evaluation: ZoneEvaluation) -> ZoneTemplate | None:
    """Devuelve texto y hábitos seguros cuando algún biomarcador salió por debajo del rango."""
    has_low_critical = bool(evaluation.low_critical_codes)
    has_high_critical = bool(evaluation.high_critical_codes)

    if evaluation.zone == "METABOLISM" and "GLUCOSE" in evaluation.low_critical_codes:
        summary = (
            "Tu glucosa salió por debajo del rango seguro y otros indicadores metabólicos "
            "están fuera de rango; necesitas evaluación médica pronta."
            if has_high_critical
            else (
                "Tu glucosa salió por debajo del rango seguro (fuera de rango) "
                "y requiere evaluación médica pronta."
            )
        )
        return (
            summary,
            (
                (
                    "Agenda control médico prioritario",
                    (
                        "Comparte este resultado de glucosa baja con un médico "
                        "para identificar la causa de forma segura."
                    ),
                ),
                (
                    "Evita ayunos prolongados y vigila síntomas",
                    (
                        "Mantén horarios regulares de comida y acude a atención médica "
                        "si sientes mareo, debilidad o sudoración."
                    ),
                ),
            ),
            MANDATORY_DOCTOR_ALERT,
        )

    if evaluation.zone == "HEART" and "BP" in evaluation.low_critical_codes:
        summary = (
            "Tu presión arterial salió por debajo del rango seguro y tus indicadores "
            "cardiovasculares están fuera de rango; requiere evaluación médica."
            if has_high_critical
            else (
                "Tu presión arterial salió por debajo del rango seguro (fuera de rango) "
                "y requiere evaluación médica."
            )
        )
        return (
            summary,
            (
                (
                    "Agenda una cita médica prioritaria",
                    "Comparte un registro de tus mediciones de presión arterial con un médico.",
                ),
                (
                    "Hidrátate y levántate despacio",
                    (
                        "Evita cambios bruscos de postura y busca atención si presentas "
                        "mareo o visión borrosa."
                    ),
                ),
            ),
            MANDATORY_DOCTOR_ALERT,
        )

    if evaluation.zone == "KIDNEYS" and "CREATININE" in evaluation.low_critical_codes:
        return (
            (
                "Tu creatinina salió por debajo del rango esperado (fuera de rango) "
                "y necesita evaluación médica."
            ),
            (
                (
                    "Agenda cita con un profesional de salud",
                    (
                        "Un médico puede valorar este resultado junto con tu alimentación, "
                        "hidratación y contextura física."
                    ),
                ),
            ),
            MANDATORY_DOCTOR_ALERT,
        )

    if (
        not has_low_critical
        and evaluation.zone == "KIDNEYS"
        and evaluation.status == "ATTENTION"
        and "CREATININE" in evaluation.low_attention_codes
    ):
        return (
            (
                "Tu creatinina salió ligeramente por debajo del rango habitual "
                "y merece seguimiento preventivo."
            ),
            (
                (
                    "Comenta este resultado en tu próximo control",
                    "Un profesional puede confirmar si este valor es habitual para tu perfil.",
                ),
                (
                    "Mantén hidratación y actividad física regular",
                    "Caminar a diario y llevar una alimentación equilibrada cuida tu bienestar.",
                ),
            ),
            ATTENTION_ETHICAL_ALERT,
        )

    return None


def build_fallback_zone_summary(evaluation: ZoneEvaluation) -> BodyZoneSummary:
    """Construye una recomendación clínica segura y coloquial sin depender de BD ni LLM."""
    low_template = _build_low_value_template(evaluation)
    summary, habits_raw, alert = (
        low_template
        if low_template is not None
        else FALLBACK_TEMPLATES[(evaluation.zone, evaluation.status)]
    )
    if evaluation.rising_codes and evaluation.status != "HIGH" and low_template is None:
        base_summary = summary.rstrip(" :.")
        summary = (
            f"{base_summary}. Además, detectamos una tendencia en ascenso en tu historial reciente."
        )
    return BodyZoneSummary(
        zone=evaluation.zone,
        label=evaluation.label,
        status=evaluation.status,
        summary=summary,
        habits=[HabitRecommendation(title=title, detail=detail) for title, detail in habits_raw],
        ethicalAlert=alert,
        requiresDoctor=evaluation.requires_doctor_signal or evaluation.status == "HIGH",
    )
