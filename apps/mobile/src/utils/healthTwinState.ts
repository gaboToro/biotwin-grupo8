import { ApiError } from '../services/api/apiError';
import { DigitalTwinSummaryResponse } from '../types';

export type HealthTwinViewState = 'loading' | 'error' | 'empty' | 'ready';

// Determina qué estado visual debe mostrar la pantalla 03 · Salud
export function resolveHealthTwinViewState(
  twin: DigitalTwinSummaryResponse | null,
  error: unknown
): HealthTwinViewState {
  if (error !== null && error !== undefined) {
    return 'error';
  }
  if (!twin) {
    return 'loading';
  }
  if (twin.zones.length === 0) {
    return 'empty';
  }
  return 'ready';
}

// Convierte errores técnicos o 404 en un mensaje claro para el paciente
export function getHealthTwinErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 404) {
    return 'Aún no tenemos tu resumen de salud disponible. Sube tus exámenes o vuelve a intentarlo más tarde.';
  }
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return 'No pudimos cargar tu gemelo digital. Revisa tu conexión e intenta de nuevo.';
  }
  return 'No pudimos cargar tu gemelo digital. Intenta nuevamente.';
}
