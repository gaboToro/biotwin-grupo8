"""Router interno para POST /internal/extract-biomarkers (DOC-09)."""

from fastapi import APIRouter, File, HTTPException, Request, UploadFile

from app.core.config import Settings, get_settings
from app.core.schemas import ExtractBiomarkersResponse
from app.ocr.extractor import extract_biomarkers_from_upload
from app.ocr.validator import FileValidationError

router = APIRouter(prefix="/internal", tags=["ocr"])


@router.post("/extract-biomarkers", response_model=ExtractBiomarkersResponse)
async def extract_biomarkers_endpoint(
    request: Request,
    file: UploadFile = File(...),
) -> ExtractBiomarkersResponse:
    """Recibe un examen PDF/JPG/PNG (<= 5 MB) y extrae biomarcadores anónimos."""
    settings: Settings = getattr(request.app.state, "settings", None) or get_settings()
    content = await file.read()
    try:
        biomarkers = extract_biomarkers_from_upload(
            content=content,
            declared_mime=file.content_type,
            filename=file.filename,
            settings=settings,
        )
    except FileValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return ExtractBiomarkersResponse(biomarkers=biomarkers)
