import { ValidationError } from './errors';

const MIN_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export function assertPasswordPolicy(password: string): void {
  if (password.length < MIN_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new ValidationError(
      `La contraseña debe tener entre ${MIN_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres.`
    );
  }
}
