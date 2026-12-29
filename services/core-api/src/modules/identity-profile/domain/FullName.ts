import { ValidationError } from './errors';

const MIN_LENGTH = 3;
const MAX_LENGTH = 120;

export class FullName {
  private constructor(readonly value: string) {}

  static create(input: string): FullName {
    const value = input.trim();
    if (value.length < MIN_LENGTH || value.length > MAX_LENGTH || /\p{Cc}/u.test(value)) {
      throw new ValidationError('Ingresa tu nombre y apellido.');
    }
    return new FullName(value);
  }
}
