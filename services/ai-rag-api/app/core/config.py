"""Configuración centralizada de ai-rag-api alineada a .env.example y ADR-07."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def _resolve_env_file() -> str | None:
    """Busca un archivo .env en el servicio o en la raíz del monorepo sin fallar en Docker."""
    current = Path(__file__).resolve().parent
    for candidate_dir in (current, *current.parents):
        candidate = candidate_dir / ".env"
        if candidate.is_file():
            return str(candidate)
    return None


ROOT_ENV_FILE = _resolve_env_file()

DEFAULT_ALLOWED_MIMES = "application/pdf,image/jpeg,image/png"


class Settings(BaseSettings):
    """Parámetros validados del microservicio privado ai-rag-api."""

    model_config = SettingsConfigDict(
        env_file=ROOT_ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    service_name: str = "biotwin-ai-rag-api"
    service_version: str = "0.1.0"
    node_env: Literal["development", "test", "production"] = Field(
        default="development", alias="NODE_ENV"
    )
    port: int = Field(default=8000, ge=1, le=65535, alias="AI_RAG_API_PORT")

    # PostgreSQL 16 con extensión pgvector (DOC-03 / ADR-06)
    database_url: str = Field(
        default="postgresql://biotwin_user:biotwin_local_password@localhost:5432/biotwin_db",
        alias="DATABASE_URL",
    )

    # Límites de seguridad anti-abuso (ADR-07)
    max_upload_size_mb: int = Field(default=5, ge=1, le=20, alias="MAX_UPLOAD_SIZE_MB")
    allowed_upload_mimes_raw: str = Field(
        default=DEFAULT_ALLOWED_MIMES, alias="ALLOWED_UPLOAD_MIMES"
    )

    # Doble motor RAG + LLM externo opcional con 0 PII (ADR-03 / ADR-04)
    gemini_api_key: SecretStr | None = Field(default=None, alias="GEMINI_API_KEY")
    enable_template_fallback: bool = Field(default=True, alias="ENABLE_TEMPLATE_FALLBACK")
    auto_seed_rag: bool = Field(default=True, alias="AUTO_SEED_RAG")
    embedding_provider: Literal["local", "fastembed", "gemini"] = Field(
        default="local", alias="EMBEDDING_PROVIDER"
    )
    embedding_dim: int = Field(default=384, ge=64, le=1536, alias="EMBEDDING_DIM")

    @field_validator("gemini_api_key", mode="before")
    @classmethod
    def _empty_secret_to_none(cls, value: object) -> object:
        """Trata una clave vacía en .env (GEMINI_API_KEY=) como ausente."""
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("database_url")
    @classmethod
    def _validate_database_url(cls, value: str) -> str:
        """Exige un esquema PostgreSQL válido para DATABASE_URL."""
        if not value.startswith(("postgresql://", "postgres://")):
            raise ValueError("DATABASE_URL debe iniciar con postgresql:// o postgres://")
        return value

    @property
    def max_upload_size_bytes(self) -> int:
        """Retorna el tamaño máximo permitido de carga en bytes."""
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def allowed_upload_mimes(self) -> tuple[str, ...]:
        """Retorna la lista blanca de tipos MIME permitidos para exámenes."""
        return tuple(
            mime.strip().lower()
            for mime in self.allowed_upload_mimes_raw.split(",")
            if mime.strip()
        )

    @property
    def has_gemini_api_key(self) -> bool:
        """Indica si hay una API key de Gemini configurada sin exponer su valor."""
        return self.gemini_api_key is not None and bool(
            self.gemini_api_key.get_secret_value().strip()
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Devuelve la instancia cacheada de configuración."""
    return Settings()
