import { AppError } from './AppError';

// Sesión ausente, inválida o de una cuenta que ya no existe: la app debe pedir un nuevo login
export class UnauthenticatedError extends AppError {
  constructor(options?: ErrorOptions) {
    super(
      'UNAUTHORIZED',
      'UNAUTHENTICATED',
      'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
      options
    );
  }
}
