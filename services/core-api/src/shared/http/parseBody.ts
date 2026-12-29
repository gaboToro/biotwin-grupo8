import type { ZodType } from 'zod';
import { AppError } from '../errors/AppError';

// Comprueba la forma del cuerpo y descarta los campos que el esquema no declara
export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError(
      'VALIDATION',
      'VALIDATION_ERROR',
      'Revisa los datos ingresados e inténtalo de nuevo.'
    );
  }
  return result.data;
}
