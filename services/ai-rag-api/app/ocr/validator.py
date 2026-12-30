"""Validación estricta de archivos médicos subidos (MIME, tamaño y magic bytes — ADR-07)."""

import io
from dataclasses import dataclass

from PIL import Image, UnidentifiedImageError

from app.core.config import Settings

PDF_MAGIC = b"%PDF-"
JPEG_MAGIC = b"\xff\xd8\xff"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


class FileValidationError(Exception):
    """Error de validación de archivo con código HTTP explícito."""

    def __init__(self, message: str, status_code: int) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class ValidatedUpload:
    """Resultado de validación de un examen médico en memoria."""

    content: bytes
    mime_type: str
    filename: str


def _detect_mime_by_magic(content: bytes) -> str | None:
    """Detecta el tipo real del binario a partir de sus magic bytes."""
    if content.startswith(PDF_MAGIC):
        return "application/pdf"
    if content.startswith(JPEG_MAGIC):
        return "image/jpeg"
    if content.startswith(PNG_MAGIC):
        return "image/png"
    return None


def validate_exam_upload(
    content: bytes,
    declared_mime: str | None,
    filename: str | None,
    settings: Settings,
) -> ValidatedUpload:
    """Valida tamaño (<= 5 MB), lista blanca MIME, firma binaria e integridad de imagen."""
    if not content:
        raise FileValidationError("El archivo de examen está vacío.", status_code=400)

    if len(content) > settings.max_upload_size_bytes:
        raise FileValidationError(
            f"El archivo excede el límite máximo permitido de {settings.max_upload_size_mb} MB.",
            status_code=413,
        )

    normalized_mime = (declared_mime or "").split(";")[0].strip().lower()
    if normalized_mime and normalized_mime not in settings.allowed_upload_mimes:
        raise FileValidationError(
            "Tipo de archivo no permitido. Usa únicamente PDF, JPG o PNG.",
            status_code=415,
        )

    detected_mime = _detect_mime_by_magic(content)
    if detected_mime is None or detected_mime not in settings.allowed_upload_mimes:
        raise FileValidationError(
            "La firma binaria del archivo no corresponde a un PDF, JPG o PNG válido.",
            status_code=415,
        )

    if normalized_mime and normalized_mime != detected_mime:
        raise FileValidationError(
            "El tipo MIME declarado no coincide con el contenido real del archivo.",
            status_code=415,
        )

    if detected_mime in ("image/jpeg", "image/png"):
        try:
            with Image.open(io.BytesIO(content)) as img:
                img.verify()
        except (UnidentifiedImageError, OSError, ValueError) as exc:
            raise FileValidationError(
                "La imagen está corrupta o no se puede decodificar.",
                status_code=415,
            ) from exc

    safe_name = (filename or "examen").strip() or "examen"
    return ValidatedUpload(content=content, mime_type=detected_mime, filename=safe_name)
