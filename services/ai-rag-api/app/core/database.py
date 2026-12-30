"""Utilidades de conexión segura a PostgreSQL 16 + pgvector."""

from collections.abc import Iterator
from contextlib import contextmanager

import psycopg
from pgvector.psycopg import register_vector

from app.core.config import Settings, get_settings


@contextmanager
def get_db_connection(
    settings: Settings | None = None,
    *,
    register_pgvector: bool = True,
    connect_timeout: int = 3,
) -> Iterator[psycopg.Connection]:
    """Abre una conexión corta a PostgreSQL y registra pgvector si está disponible."""
    cfg = settings or get_settings()
    conn = psycopg.connect(cfg.database_url, connect_timeout=connect_timeout)
    try:
        if register_pgvector:
            try:
                register_vector(conn)
            except psycopg.ProgrammingError:
                # Si la extensión aún no existe en la BD destino, se omite el registro
                conn.rollback()
        yield conn
    finally:
        conn.close()


def ensure_pgvector_extension(settings: Settings | None = None) -> None:
    """Habilita la extensión pgvector de forma idempotente."""
    with get_db_connection(settings, register_pgvector=False) as conn:
        with conn.cursor() as cur:
            cur.execute("CREATE EXTENSION IF NOT EXISTS vector;")
        conn.commit()


def ping_database(settings: Settings | None = None) -> dict[str, object]:
    """Verifica conectividad a PostgreSQL y presencia de la extensión pgvector."""
    try:
        with get_db_connection(settings, register_pgvector=False, connect_timeout=2) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1;")
                cur.execute("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector');")
                row = cur.fetchone()
                has_pgvector = bool(row and row[0])
        return {"connected": True, "pgvector": has_pgvector}
    except Exception:
        # Nunca exponer credenciales ni detalles internos de conexión en respuestas HTTP
        return {"connected": False, "pgvector": False}
