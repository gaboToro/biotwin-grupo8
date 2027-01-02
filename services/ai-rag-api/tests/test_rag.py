"""Pruebas unitarias e integración pgvector del motor RAG y seed sintético (AI-04)."""

import os

import numpy as np
import pytest

from app.core.config import Settings
from app.ethics.clinical_filter import contains_forbidden_clinical_claims
from app.ethics.pii_guard import assert_no_pii
from app.predictor.engine import ZoneEvaluation
from app.rag.embeddings import build_zone_query_text, embed_clinical_text
from app.rag.repository import PgVectorRagRepository, RagCaseMatch
from app.rag.synthesizer import synthesize_zone_summary
from scripts.seed_rag_cases import (
    generate_synthetic_clinical_cases,
    seed_database,
    seed_on_startup,
)


def _cosine(a: list[float], b: list[float]) -> float:
    va = np.array(a, dtype=np.float32)
    vb = np.array(b, dtype=np.float32)
    return float(np.dot(va, vb) / (np.linalg.norm(va) * np.linalg.norm(vb)))


def test_local_embeddings_are_384d_unit_vectors_and_preserve_clinical_similarity() -> None:
    """Valida 384 dimensiones, norma unitaria y mayor similitud en la zona clínica correcta."""
    settings = Settings(_env_file=None, EMBEDDING_PROVIDER="local")
    query = embed_clinical_text("zona metabolism riesgo attention glucose hba1c rising", settings)
    met_case = embed_clinical_text(
        "zona metabolism riesgo attention glucose azucar pasos", settings
    )
    kid_case = embed_clinical_text("zona kidneys riesgo optimal creatinine agua", settings)

    assert len(query) == 384
    assert pytest.approx(float(np.linalg.norm(query)), abs=1e-4) == 1.0
    assert _cosine(query, met_case) > _cosine(query, kid_case)


def test_synthetic_seed_generates_600_balanced_ethically_safe_cases() -> None:
    """Verifica 600 casos sintéticos (DOC-06), 0 PII y 0 frases clínicas prohibidas."""
    cases = generate_synthetic_clinical_cases(total_cases=600)
    assert len(cases) == 600

    zones = {c.body_zone for c in cases}
    risks = {c.risk_level for c in cases}
    assert zones == {"HEART", "METABOLISM", "KIDNEYS", "MUSCLE"}
    assert risks == {"OPTIMAL", "ATTENTION", "HIGH"}

    for case in cases[:60]:
        assert len(case.embedding) == 384
        assert not contains_forbidden_clinical_claims(case.plain_explanation)
        assert not contains_forbidden_clinical_claims(case.habit_recommendation)
        assert_no_pii(
            {
                "explanation": case.plain_explanation,
                "habit": case.habit_recommendation,
                "citation": case.medical_citation,
            }
        )


def test_synthesizer_uses_knn_matches_and_falls_back_when_db_unavailable() -> None:
    """Comprueba consumo de resultados k-NN y respaldo determinista si pgvector falla."""
    settings = Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=True)
    evaluation = ZoneEvaluation(
        zone="METABOLISM",
        label="Metabolismo",
        status="ATTENTION",
        attention_codes=("GLUCOSE", "HBA1C"),
        rising_codes=("GLUCOSE",),
        avg_daily_steps=7420,
    )

    class _FakeRepo:
        def search_similar_cases(self, query_vector, body_zone, *, risk_level=None, limit=3):
            assert len(query_vector) == 384
            assert body_zone == "METABOLISM"
            return [
                RagCaseMatch(
                    id=1,
                    case_code="BT-MET-ATT-0001",
                    body_zone="METABOLISM",
                    risk_level="ATTENTION",
                    plain_explanation="Tu azúcar y grasas salieron un poco altos.",
                    habit_recommendation=(
                        "Camina 8,000 pasos al día | Ayuda a bajar tu azúcar en 3 meses."
                    ),
                    medical_citation="Shamanna et al., 2024",
                    similarity=0.94,
                )
            ]

    summary_from_rag = synthesize_zone_summary(evaluation, settings, repository=_FakeRepo())
    assert summary_from_rag.status == "ATTENTION"
    assert summary_from_rag.requires_doctor is False
    assert summary_from_rag.habits[0].title == "Camina 8,000 pasos al día"

    class _OfflineRepo:
        def search_similar_cases(self, query_vector, body_zone, *, risk_level=None, limit=3):
            raise ConnectionError("PostgreSQL no disponible")

    summary_from_fallback = synthesize_zone_summary(evaluation, settings, repository=_OfflineRepo())
    assert summary_from_fallback.zone == "METABOLISM"
    assert len(summary_from_fallback.habits) >= 1


def test_synthesizer_low_glucose_bypasses_high_range_rag_cases() -> None:
    """Incluso con RAG activo, glucosa baja (< 70) no usa textos de rango alto ni reduce azúcar."""
    settings = Settings(_env_file=None, ENABLE_TEMPLATE_FALLBACK=True)
    evaluation = ZoneEvaluation(
        zone="METABOLISM",
        label="Metabolismo",
        status="HIGH",
        high_codes=("GLUCOSE",),
        low_critical_codes=("GLUCOSE",),
        avg_daily_steps=7500,
        requires_doctor_signal=True,
    )

    class _HighRangeRepo:
        def search_similar_cases(self, query_vector, body_zone, *, risk_level=None, limit=3):
            return [
                RagCaseMatch(
                    id=1,
                    case_code="BT-MET-HIG-0001",
                    body_zone="METABOLISM",
                    risk_level="HIGH",
                    plain_explanation="Tu glucosa está en rango alto.",
                    habit_recommendation="Reduce azúcares añadidos | Evita bebidas dulces.",
                    medical_citation="Shamanna et al., 2024",
                    similarity=0.99,
                )
            ]

    result = synthesize_zone_summary(evaluation, settings, repository=_HighRangeRepo())
    assert result.status == "HIGH"
    assert result.requires_doctor is True
    assert "por debajo" in result.summary.lower()
    assert "rango alto" not in result.summary.lower()
    assert all(
        "azúcar" not in h.title.lower() and "azucar" not in h.title.lower()
        for h in result.habits
    )


def test_seed_on_startup_respects_auto_seed_flag_and_template_fallback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Si AUTO_SEED_RAG=false omite seed; si BD cae y hay fallback, arranca sin abortar."""
    disabled_settings = Settings(_env_file=None, AUTO_SEED_RAG=False)
    assert seed_on_startup(disabled_settings, max_attempts=1, retry_delay_seconds=0) is None

    def _boom(*args, **kwargs):
        raise ConnectionError("PostgreSQL sin conexión")

    monkeypatch.setattr("scripts.seed_rag_cases.seed_database", _boom)

    fallback_settings = Settings(
        _env_file=None,
        AUTO_SEED_RAG=True,
        ENABLE_TEMPLATE_FALLBACK=True,
    )
    assert seed_on_startup(fallback_settings, max_attempts=2, retry_delay_seconds=0) is None

    strict_settings = Settings(
        _env_file=None,
        AUTO_SEED_RAG=True,
        ENABLE_TEMPLATE_FALLBACK=False,
    )
    with pytest.raises(ConnectionError):
        seed_on_startup(strict_settings, max_attempts=1, retry_delay_seconds=0)


@pytest.mark.skipif(
    os.getenv("BIOTWIN_RUN_PGVECTOR_TESTS") != "1",
    reason="Integración pgvector activa solo cuando BIOTWIN_RUN_PGVECTOR_TESTS=1",
)
def test_pgvector_seed_and_knn_search_live_postgres() -> None:
    """Prueba real end-to-end contra PostgreSQL 16 + pgvector (seed 600 casos + k-NN)."""
    settings = Settings(_env_file=None)
    total = seed_database(settings, total_cases=600)
    assert total >= 600

    repo = PgVectorRagRepository(settings)
    assert repo.count_cases() >= 600

    evaluation = ZoneEvaluation(
        zone="METABOLISM",
        label="Metabolismo",
        status="ATTENTION",
        attention_codes=("GLUCOSE", "HBA1C"),
        rising_codes=("GLUCOSE",),
        avg_daily_steps=7420,
    )
    query_vec = embed_clinical_text(build_zone_query_text(evaluation), settings)
    matches = repo.search_similar_cases(query_vec, "METABOLISM", risk_level="ATTENTION", limit=3)

    assert len(matches) == 3
    assert all(m.body_zone == "METABOLISM" and m.risk_level == "ATTENTION" for m in matches)
    assert matches[0].similarity >= matches[-1].similarity
