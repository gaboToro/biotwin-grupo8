import { ApiError } from '../../services/api/apiError';
import { getFriendlyErrorMessage } from '../errorMessages';

describe('getFriendlyErrorMessage', () => {
  test('traduce HTTP 404 a mensaje claro de disponibilidad', () => {
    const err = new ApiError('No encontramos lo que buscas.', 404);
    expect(getFriendlyErrorMessage(err)).toBe('Esta función o recurso aún no está disponible.');
  });

  test('conserva el mensaje del backend en otros ApiError', () => {
    const err = new ApiError('Demasiados intentos, espera un minuto.', 429);
    expect(getFriendlyErrorMessage(err)).toBe('Demasiados intentos, espera un minuto.');
  });

  test('traduce errores de red a mensaje amigable', () => {
    expect(getFriendlyErrorMessage(new Error('Network request failed'))).toContain(
      'Revisa tu conexión'
    );
  });

  test('usa fallback cuando el error no es un Error', () => {
    expect(getFriendlyErrorMessage(null, 'Fallo desconocido')).toBe('Fallo desconocido');
  });
});
