"""Punto de entrada FastAPI del microservicio privado BioTwin ai-rag-api."""

from fastapi import FastAPI

from app.api.ocr_router import router as ocr_router
from app.api.twin_router import router as twin_router
from app.core.config import Settings, get_settings
from app.core.database import ping_database
from app.core.schemas import HealthResponse


def create_app(settings: Settings | None = None) -> FastAPI:
    """Construye y configura la instancia FastAPI de ai-rag-api."""
    cfg = settings or get_settings()

    application = FastAPI(
        title="BioTwin AI & RAG Internal API",
        version=cfg.service_version,
        description=(
            "Microservicio privado interno de BioTwin para OCR de exámenes, "
            "predicción longitudinal, recuperación vectorial RAG (pgvector) "
            "y Filtro Clínico Ético con política estricta de CERO PII (LOPDP)."
        ),
    )
    application.state.settings = cfg
    application.include_router(ocr_router)
    application.include_router(twin_router)

    @application.get("/health", response_model=HealthResponse, tags=["health"])
    def health() -> HealthResponse:
        """Verifica salud operativa del servicio y conectividad a PostgreSQL/pgvector."""
        db_status = ping_database(cfg)
        connected = bool(db_status["connected"])
        pgvector_ready = bool(db_status["pgvector"])
        # El servicio sigue operativo con fallback si ENABLE_TEMPLATE_FALLBACK=true (ADR-03)
        overall_status = "ok" if (connected or cfg.enable_template_fallback) else "degraded"
        return HealthResponse(
            status=overall_status,
            service=cfg.service_name,
            version=cfg.service_version,
            database_connected=connected,
            pgvector_ready=pgvector_ready,
            template_fallback_enabled=cfg.enable_template_fallback,
        )

    return application


app = create_app()
