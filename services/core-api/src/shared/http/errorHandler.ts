import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, type AppErrorKind } from '../errors/AppError';
import { describeError } from '../errors/describeError';

interface HttpError {
  status: number;
  code: string;
  message: string;
}

const STATUS_BY_KIND: Record<AppErrorKind, number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  UNPROCESSABLE: 422,
  RATE_LIMITED: 429,
  UNAVAILABLE: 503,
};

const INTERNAL_ERROR: HttpError = {
  status: 500,
  code: 'INTERNAL_ERROR',
  message: 'Ocurrió un error inesperado. Inténtalo de nuevo más tarde.',
};

// Errores que generan Express y su lector de JSON ante una solicitud incorrecta
function fromFramework(error: unknown): HttpError | undefined {
  const { status, type } = (error ?? {}) as { status?: unknown; type?: unknown };
  if (type === 'entity.parse.failed') {
    return { status: 400, code: 'INVALID_JSON', message: 'La solicitud no tiene un formato válido.' };
  }
  if (status === 413) {
    return { status, code: 'PAYLOAD_TOO_LARGE', message: 'La solicitud supera el tamaño permitido.' };
  }
  if (status === 415) {
    return { status, code: 'UNSUPPORTED_MEDIA_TYPE', message: 'El formato enviado no es compatible.' };
  }
  if (status === 400) {
    return { status, code: 'BAD_REQUEST', message: 'La solicitud no es válida.' };
  }
  return undefined;
}

function toHttpError(error: unknown): HttpError {
  if (error instanceof AppError) {
    return { status: STATUS_BY_KIND[error.kind], code: error.code, message: error.message };
  }
  return fromFramework(error) ?? INTERNAL_ERROR;
}

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError('NOT_FOUND', 'NOT_FOUND', 'No encontramos lo que buscas.'));
};

// Express identifica un manejador de errores por sus cuatro parámetros
export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const { status, code, message } = toHttpError(error);
  // Un AppError es un caso previsto: si hace falta, lo registra quien lo detecta
  if (status >= 500 && !(error instanceof AppError)) {
    // Sin URL ni cuerpo: podrían incluir datos personales
    console.error('[http] Error interno', { method: req.method, ...describeError(error) });
  }
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.status(status).json({ code, message });
};
