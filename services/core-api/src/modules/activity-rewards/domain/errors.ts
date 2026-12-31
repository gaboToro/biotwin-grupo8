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

export class RewardNotFoundError extends AppError {
  constructor() {
    super('NOT_FOUND', 'REWARD_NOT_FOUND', 'Este premio ya no está disponible. Elige otro.');
  }
}

export class RewardLockedError extends AppError {
  constructor() {
    super(
      'CONFLICT',
      'REWARD_LOCKED',
      'Aún no completas 5 días con tu meta de pasos esta semana. ¡Sigue así!'
    );
  }
}

export class RewardAlreadyRedeemedError extends AppError {
  constructor() {
    super(
      'CONFLICT',
      'REWARD_ALREADY_REDEEMED',
      'Ya canjeaste este premio esta semana. Revisa tu correo.'
    );
  }
}

export class WeeklyRewardLimitError extends AppError {
  constructor() {
    super(
      'CONFLICT',
      'WEEKLY_REWARD_LIMIT',
      'Ya canjeaste todos tus premios de esta semana. El lunes puedes empezar de nuevo.'
    );
  }
}
