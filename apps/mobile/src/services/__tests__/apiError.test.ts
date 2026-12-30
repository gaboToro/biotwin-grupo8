import { ApiError, isUnauthorizedError, parseApiError } from '../api/apiError';

// Pruebas del manejo de errores { code, message } y detección de sesión expirada (401)
describe('parseApiError', () => {
  it('extrae únicamente message y code desde el JSON del backend', () => {
    const err = parseApiError(
      JSON.stringify({ code: 'INVALID_CREDENTIALS', message: 'Correo o clave incorrectos.' }),
      401
    );
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe('Correo o clave incorrectos.');
    expect(err.code).toBe('INVALID_CREDENTIALS');
    expect(err.status).toBe(401);
    expect(isUnauthorizedError(err)).toBe(true);
  });

  it('no marca como 401 un error de red ni un 500', () => {
    expect(isUnauthorizedError(new Error('Network request failed'))).toBe(false);
    expect(isUnauthorizedError(parseApiError('{"code":"INTERNAL_ERROR","message":"Error"}', 500))).toBe(false);
  });
});
