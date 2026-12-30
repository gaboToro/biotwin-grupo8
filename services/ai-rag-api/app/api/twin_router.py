"""Router interno para POST /internal/evaluate-twin (DOC-09 / LOPDP)."""

from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError

from app.core.config import Settings, get_settings
from app.core.schemas import EvaluateTwinRequest, EvaluateTwinResponse
from app.ethics.pii_guard import PiiViolationError, assert_no_pii
from app.predictor.engine import evaluate_twin_zones
from app.rag.synthesizer import synthesize_zone_summary

router = APIRouter(prefix="/internal", tags=["digital-twin"])


@router.post("/evaluate-twin", response_model=EvaluateTwinResponse)
async def evaluate_twin_endpoint(request: Request) -> EvaluateTwinResponse:
    """Evalúa biomarcadores anónimos, historial y pasos para generar las 4 zonas del Gemelo."""
    try:
        raw_payload = await request.json()
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail="El cuerpo de la solicitud debe ser JSON válido.",
        ) from exc

    # 1. Guardia estricta CERO PII (LOPDP / ADR-07) antes de validar o procesar
    try:
        assert_no_pii(raw_payload)
    except PiiViolationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    # 2. Validación de contrato DOC-09
    try:
        parsed_request = EvaluateTwinRequest.model_validate(raw_payload)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors()) from exc

    settings: Settings = getattr(request.app.state, "settings", None) or get_settings()

    # 3. Predictor longitudinal -> 4. RAG pgvector / fallback -> 5. Filtro Clínico Ético
    evaluations = evaluate_twin_zones(parsed_request)
    zones = [synthesize_zone_summary(zone_eval, settings) for zone_eval in evaluations]
    return EvaluateTwinResponse(zones=zones)
