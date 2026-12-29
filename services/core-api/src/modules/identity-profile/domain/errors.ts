import { AppError } from '../../../shared/errors/AppError';

export class ValidationError extends AppError {
  constructor(message: string) {
    super('VALIDATION', 'VALIDATION_ERROR', message);
  }
}

export class EmailNotAvailableError extends AppError {
  constructor(options?: ErrorOptions) {
    super(
      'CONFLICT',
      'EMAIL_NOT_AVAILABLE',
      'No puedes usar ese correo. Prueba con otro.',
      options
    );
  }
}

// No indica si coincide el correo o la cédula, para no revelar quién tiene cuenta
export class AccountAlreadyExistsError extends AppError {
  constructor(options?: ErrorOptions) {
    super(
      'CONFLICT',
      'ACCOUNT_ALREADY_EXISTS',
      'Ya existe una cuenta con estos datos. Intenta iniciar sesión.',
      options
    );
  }
}
