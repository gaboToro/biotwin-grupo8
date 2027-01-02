import { ApiError } from '../services/api/apiError';

// Convierte cualquier error de API o red en un mensaje claro para el paciente
export function getFriendlyErrorMessage(
  error: unknown,
  fallback = 'No pudimos completar esta acción. Intenta nuevamente.'
): string {
  if (error instanceof ApiError) {
    if (error.status === 404) {
      return 'Esta función o recurso aún no está disponible.';
    }
    return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.toLowerCase().includes('network')
      ? 'No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.'
      : error.message;
  }
  return fallback;
}
