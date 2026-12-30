"""Contratos Pydantic alineados 1 a 1 con Confluence DOC-09 y apps/mobile."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

BiomarkerCode = Literal["GLUCOSE", "HBA1C", "TRIGLYCERIDES", "BP", "CREATININE"]
HealthStatus = Literal["OPTIMAL", "ATTENTION", "HIGH"]
BodyZoneId = Literal["HEART", "METABOLISM", "KIDNEYS", "MUSCLE"]


class ExtractedBiomarker(BaseModel):
    """Biomarcador individual extraído desde PDF o imagen de laboratorio."""

    code: BiomarkerCode
    value: float | int | str
    unit: str


class ExtractBiomarkersResponse(BaseModel):
    """Respuesta oficial de POST /internal/extract-biomarkers (DOC-09)."""

    biomarkers: list[ExtractedBiomarker]


class BiomarkerInput(BaseModel):
    """Lectura anonimizada de un biomarcador recibida desde core-api."""

    model_config = ConfigDict(extra="forbid")

    code: BiomarkerCode
    value: float | int | str
    unit: str | None = None


class HistoryPoint(BaseModel):
    """Punto histórico longitudinal de un biomarcador (sin PII)."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    year: int | None = Field(default=None, ge=1990, le=2100)
    measured_at: str | None = Field(default=None, alias="measuredAt")
    code: BiomarkerCode
    value: float | int | str


class EvaluateTwinRequest(BaseModel):
    """Solicitud oficial de POST /internal/evaluate-twin (0 PII — LOPDP)."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    age: int | None = Field(default=None, ge=1, le=120)
    avg_daily_steps: int = Field(default=0, ge=0, le=100_000, alias="avgDailySteps")
    current_biomarkers: list[BiomarkerInput] = Field(
        default_factory=list, alias="currentBiomarkers"
    )
    history: list[HistoryPoint] = Field(default_factory=list)


class HabitRecommendation(BaseModel):
    """Hábito preventivo concreto mostrado en el Bottom Sheet de 03 · Salud."""

    title: str
    detail: str


class BodyZoneSummary(BaseModel):
    """Resumen de una zona corporal del Gemelo Digital (DOC-09 / apps/mobile)."""

    model_config = ConfigDict(populate_by_name=True)

    zone: BodyZoneId
    label: str
    status: HealthStatus
    summary: str
    habits: list[HabitRecommendation]
    ethical_alert: str = Field(alias="ethicalAlert", serialization_alias="ethicalAlert")
    requires_doctor: bool = Field(alias="requiresDoctor", serialization_alias="requiresDoctor")


class EvaluateTwinResponse(BaseModel):
    """Respuesta oficial de POST /internal/evaluate-twin (DOC-09)."""

    zones: list[BodyZoneSummary]


class HealthResponse(BaseModel):
    """Estado operativo del microservicio ai-rag-api."""

    model_config = ConfigDict(populate_by_name=True)

    status: Literal["ok", "degraded"]
    service: str
    version: str
    database_connected: bool = Field(serialization_alias="databaseConnected")
    pgvector_ready: bool = Field(serialization_alias="pgvectorReady")
    template_fallback_enabled: bool = Field(serialization_alias="templateFallbackEnabled")
