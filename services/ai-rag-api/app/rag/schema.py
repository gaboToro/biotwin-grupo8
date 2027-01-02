"""Esquema SQL idempotente para la tabla vectorial clinical_rag_cases (DOC-03)."""

from app.core.config import Settings
from app.core.database import get_db_connection

CREATE_EXTENSION_SQL = "CREATE EXTENSION IF NOT EXISTS vector;"

CREATE_CLINICAL_RAG_CASES_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS clinical_rag_cases (
    id SERIAL PRIMARY KEY,
    case_code TEXT UNIQUE NOT NULL,
    body_zone TEXT NOT NULL CHECK (body_zone IN ('HEART', 'METABOLISM', 'KIDNEYS', 'MUSCLE')),
    risk_level TEXT NOT NULL CHECK (risk_level IN ('OPTIMAL', 'ATTENTION', 'HIGH')),
    embedding vector(384) NOT NULL,
    plain_explanation TEXT NOT NULL,
    habit_recommendation TEXT NOT NULL,
    medical_citation TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
"""

CREATE_RAG_INDEXES_SQL = (
    """
    CREATE INDEX IF NOT EXISTS idx_clinical_rag_cases_zone_risk
        ON clinical_rag_cases (body_zone, risk_level);
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_clinical_rag_cases_embedding_cosine
        ON clinical_rag_cases
        USING hnsw (embedding vector_cosine_ops);
    """,
)


def apply_rag_schema(cur: object) -> None:
    """Ejecuta el DDL idempotente de pgvector y clinical_rag_cases sobre un cursor abierto."""
    cur.execute(CREATE_EXTENSION_SQL)  # type: ignore[attr-defined]
    cur.execute(CREATE_CLINICAL_RAG_CASES_TABLE_SQL)  # type: ignore[attr-defined]
    for idx_sql in CREATE_RAG_INDEXES_SQL:
        cur.execute(idx_sql)  # type: ignore[attr-defined]


def ensure_rag_schema(settings: Settings | None = None) -> None:
    """Crea la extensión pgvector, la tabla clinical_rag_cases y sus índices vectoriales."""
    with get_db_connection(settings, register_pgvector=False) as conn:
        with conn.cursor() as cur:
            apply_rag_schema(cur)
        conn.commit()
