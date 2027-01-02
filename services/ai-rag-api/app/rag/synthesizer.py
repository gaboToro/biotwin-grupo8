"""Orquestador RAG: k-NN pgvector + redacción opcional sin PII + Filtro Clínico Ético."""

import json
import re
from typing import Protocol

import httpx

from app.core.config import Settings
from app.core.schemas import BodyZoneId, BodyZoneSummary, HabitRecommendation, HealthStatus
from app.ethics.clinical_filter import (
    ATTENTION_ETHICAL_ALERT,
    MANDATORY_DOCTOR_ALERT,
    OPTIMAL_ETHICAL_ALERT,
    apply_ethical_clinical_filter,
)
from app.predictor.engine import ZoneEvaluation
from app.rag.embeddings import build_zone_query_text, embed_clinical_text
from app.rag.repository import PgVectorRagRepository, RagCaseMatch
from app.rag.templates import build_fallback_zone_summary


class RagSearchPort(Protocol):
    """Puerto mínimo de búsqueda vectorial para facilitar pruebas unitarias."""

    def search_similar_cases(
        self,
        query_vector: list[float],
        body_zone: BodyZoneId,
        *,
        risk_level: HealthStatus | None = None,
        limit: int = 3,
    ) -> list[RagCaseMatch]: ...


def _parse_habit_entry(raw_habit: str) -> HabitRecommendation:
    """Separa 'Título | Detalle' en un objeto HabitRecommendation limpio."""
    if "|" in raw_habit:
        title, detail = raw_habit.split("|", maxsplit=1)
        return HabitRecommendation(title=title.strip(), detail=detail.strip())
    return HabitRecommendation(
        title=raw_habit.strip()[:80],
        detail="Hábito preventivo respaldado en casos clínicos similares.",
    )


def _rewrite_summary_with_gemini(
    evaluation: ZoneEvaluation,
    matches: list[RagCaseMatch],
    api_key: str,
) -> str | None:
    """Redacta una explicación breve en español coloquial usando SOLO datos anónimos (0 PII)."""
    context_lines = [
        f"- {m.plain_explanation} ({m.medical_citation})" for m in matches[:2]
    ]
    prompt = (
        "Eres el asistente preventivo de BioTwin. Redacta UNA sola oración corta y amable "
        "en español coloquial (máximo 160 caracteres) para el usuario sobre la zona "
        f"{evaluation.label} en estado {evaluation.status}. "
        "REGLAS ESTRICTAS: NO diagnostiques enfermedades, NO recetes medicamentos ni dosis, "
        "NO uses tecnicismos complejos. Responde solo JSON: {\"summary\": \"...\"}.\n"
        "Patrones clínicos recuperados:\n" + "\n".join(context_lines)
    )
    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        "gemini-2.5-flash:generateContent"
    )
    response = httpx.post(
        endpoint,
        headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
        json={
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2},
        },
        timeout=10.0,
    )
    response.raise_for_status()
    candidates = response.json().get("candidates") or []
    if not candidates:
        return None
    parts = candidates[0].get("content", {}).get("parts") or []
    raw_text = "\n".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
    fence = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", raw_text, re.DOTALL)
    if fence:
        raw_text = fence.group(1)
    parsed = json.loads(raw_text)
    summary = str(parsed.get("summary", "")).strip()
    return summary or None


def synthesize_zone_summary(
    evaluation: ZoneEvaluation,
    settings: Settings,
    repository: RagSearchPort | None = None,
) -> BodyZoneSummary:
    """Combina búsqueda k-NN en pgvector, fallback determinista y Filtro Clínico Ético."""
    # Lecturas por debajo del rango seguro (ej. glucosa < 70 o presión < 90/60) usan
    # recomendaciones direccionales seguras para evitar consejos de rango alto.
    if evaluation.low_critical_codes or (
        evaluation.low_attention_codes and evaluation.status == "ATTENTION"
    ):
        directional_fallback = build_fallback_zone_summary(evaluation)
        return apply_ethical_clinical_filter(directional_fallback, evaluation)

    repo = repository or PgVectorRagRepository(settings)
    query_text = build_zone_query_text(evaluation)
    query_vector = embed_clinical_text(query_text, settings)

    matches: list[RagCaseMatch] = []
    try:
        matches = repo.search_similar_cases(
            query_vector,
            evaluation.zone,
            risk_level=evaluation.status,
            limit=3,
        )
        if not matches:
            matches = repo.search_similar_cases(
                query_vector,
                evaluation.zone,
                risk_level=None,
                limit=3,
            )
    except Exception:
        if not settings.enable_template_fallback:
            raise
        matches = []

    if not matches:
        fallback = build_fallback_zone_summary(evaluation)
        return apply_ethical_clinical_filter(fallback, evaluation)

    primary = matches[0]
    summary = primary.plain_explanation
    if evaluation.rising_codes and evaluation.status != "HIGH":
        base_summary = summary.rstrip(" :.")
        summary = (
            f"{base_summary}. Notamos una tendencia en ascenso en tu historial reciente."
        )

    if settings.has_gemini_api_key and settings.gemini_api_key is not None:
        try:
            rewritten = _rewrite_summary_with_gemini(
                evaluation,
                matches,
                settings.gemini_api_key.get_secret_value(),
            )
            if rewritten:
                summary = rewritten
        except Exception:
            # Ante cualquier error de red o cuota, se conserva el resumen recuperado de pgvector
            pass

    seen_titles: set[str] = set()
    habits: list[HabitRecommendation] = []
    for match in matches:
        habit = _parse_habit_entry(match.habit_recommendation)
        key = habit.title.lower()
        if key not in seen_titles:
            seen_titles.add(key)
            habits.append(habit)
        if len(habits) >= 2:
            break

    default_alert = (
        MANDATORY_DOCTOR_ALERT
        if evaluation.status == "HIGH" or evaluation.requires_doctor_signal
        else (
            ATTENTION_ETHICAL_ALERT
            if evaluation.status == "ATTENTION"
            else OPTIMAL_ETHICAL_ALERT
        )
    )

    candidate = BodyZoneSummary(
        zone=evaluation.zone,
        label=evaluation.label,
        status=evaluation.status,
        summary=summary,
        habits=habits,
        ethicalAlert=default_alert,
        requiresDoctor=evaluation.requires_doctor_signal or evaluation.status == "HIGH",
    )
    return apply_ethical_clinical_filter(candidate, evaluation)
