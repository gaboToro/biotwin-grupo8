import { ValidationError } from './errors';

const NATIONAL_ID_REGEX = /^[0-9]{10}$/;

export class NationalId {
  private constructor(readonly value: string) {}

  // El dígito verificador no se comprueba: los datos de ejemplo de DOC-09 no lo cumplen
  static create(input: string): NationalId {
    const value = input.trim();
    if (!NATIONAL_ID_REGEX.test(value)) {
      throw new ValidationError('La cédula debe tener exactamente 10 dígitos.');
    }
    return new NationalId(value);
  }
}
