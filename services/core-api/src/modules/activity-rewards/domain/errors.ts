import { AppError } from '../../../shared/errors/AppError';

export class InvalidActivityError extends AppError {
  constructor() {
    super('VALIDATION', 'VALIDATION_ERROR', 'Los pasos o las horas de sueño no son válidos.');
  }
}

export class InvalidActivityDateError extends AppError {
  constructor() {
    super(
      'VALIDATION',
      'INVALID_ACTIVITY_DATE',
      'Solo puedes registrar pasos de hoy o de los 6 días anteriores. Revisa la fecha de tu teléfono.'
    );
  }
}
