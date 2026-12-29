import { ValidationError } from './errors';

const MAX_LENGTH = 254;
const EMAIL_REGEX = /^[^\s@\p{Cc}]+@[^\s@\p{Cc}]+\.[^\s@\p{Cc}]+$/u;

export class Email {
  private constructor(readonly value: string) {}

  static create(input: string): Email {
    const value = input.trim().toLowerCase();
    if (value.length > MAX_LENGTH || !EMAIL_REGEX.test(value)) {
      throw new ValidationError('Ingresa un correo electrónico válido.');
    }
    return new Email(value);
  }
}
