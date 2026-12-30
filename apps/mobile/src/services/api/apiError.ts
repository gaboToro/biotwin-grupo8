// Error tipado para respuestas HTTP del backend ({ code, message })
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function parseApiError(rawBody: string, status: number): ApiError {
  const fallback = `Error HTTP ${status}`;
  if (!rawBody) return new ApiError(fallback, status);
  try {
    const parsed = JSON.parse(rawBody) as { code?: unknown; message?: unknown };
    const message =
      typeof parsed.message === 'string' && parsed.message.trim().length > 0
        ? parsed.message.trim()
        : fallback;
    const code = typeof parsed.code === 'string' ? parsed.code : undefined;
    return new ApiError(message, status, code);
  } catch {
    return new ApiError(rawBody.trim() || fallback, status);
  }
}

export function isUnauthorizedError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}
