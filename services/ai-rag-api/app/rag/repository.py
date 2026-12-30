"""Repositorio k-NN sobre PostgreSQL 16 + pgvector para clinical_rag_cases (DOC-03)."""

from dataclasses import dataclass

from app.core.config import Settings
from app.core.database import get_db_connection
from app.core.schemas import BodyZoneId, HealthStatus


@dataclass(frozen=True)
class RagCaseMatch:
    """Caso clínico preventivo recuperado desde pgvector por similitud de coseno."""

    id: int
    case_code: str
    body_zone: BodyZoneId
    risk_level: HealthStatus
    plain_explanation: str
    habit_recommendation: str
    medical_citation: str
    similarity: float


class PgVectorRagRepository:
    """Ejecuta consultas k-NN por similitud de coseno (<=>) en clinical_rag_cases."""

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings

    def count_cases(self) -> int:
        """Retorna cuántos casos clínicos vectorizados existen en clinical_rag_cases."""
        with get_db_connection(self._settings, register_pgvector=False) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM clinical_rag_cases;")
                row = cur.fetchone()
                return int(row[0]) if row else 0

    def search_similar_cases(
        self,
        query_vector: list[float],
        body_zone: BodyZoneId,
        *,
        risk_level: HealthStatus | None = None,
        limit: int = 3,
    ) -> list[RagCaseMatch]:
        """Recupera los k casos más similares usando distancia de coseno en pgvector."""
        vector_literal = "[" + ",".join(f"{v:.6f}" for v in query_vector) + "]"

        if risk_level is not None:
            sql = """
                SELECT
                    id,
                    case_code,
                    body_zone,
                    risk_level,
                    plain_explanation,
                    habit_recommendation,
                    medical_citation,
                    1 - (embedding <=> %s::vector) AS similarity
                FROM clinical_rag_cases
                WHERE body_zone = %s AND risk_level = %s
                ORDER BY embedding <=> %s::vector ASC
                LIMIT %s;
            """
            params: tuple[object, ...] = (
                vector_literal,
                body_zone,
                risk_level,
                vector_literal,
                limit,
            )
        else:
            sql = """
                SELECT
                    id,
                    case_code,
                    body_zone,
                    risk_level,
                    plain_explanation,
                    habit_recommendation,
                    medical_citation,
                    1 - (embedding <=> %s::vector) AS similarity
                FROM clinical_rag_cases
                WHERE body_zone = %s
                ORDER BY embedding <=> %s::vector ASC
                LIMIT %s;
            """
            params = (vector_literal, body_zone, vector_literal, limit)

        with get_db_connection(self._settings, register_pgvector=False) as conn:
            with conn.cursor() as cur:
                cur.execute(sql, params)
                rows = cur.fetchall()

        return [
            RagCaseMatch(
                id=int(row[0]),
                case_code=str(row[1]),
                body_zone=row[2],
                risk_level=row[3],
                plain_explanation=str(row[4]),
                habit_recommendation=str(row[5]),
                medical_citation=str(row[6]),
                similarity=round(float(row[7]), 4),
            )
            for row in rows
        ]
