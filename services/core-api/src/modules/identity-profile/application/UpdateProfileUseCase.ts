import { AppError } from '../../../shared/errors/AppError';
import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import { Email } from '../domain/Email';
import { ValidationError } from '../domain/errors';
import { FullName } from '../domain/FullName';
import type { IPatientRepository } from '../domain/IPatientRepository';
import { assertPasswordPolicy } from '../domain/passwordPolicy';
import type { PasswordHasher } from './ports';

export interface UpdateProfileInput {
  fullName?: string;
  email?: string;
  currentPassword?: string;
  newPassword?: string;
}

// Respuesta de PATCH /profile/me (DOC-09)
export interface UpdatedProfile {
  updated: true;
  user: { fullName: string; email: string };
}

interface Dependencies {
  patients: IPatientRepository;
  passwordHasher: PasswordHasher;
}

interface PasswordChange {
  current: string;
  next: string;
}

function parsePasswordChange(input: UpdateProfileInput): PasswordChange | undefined {
  const { currentPassword: current, newPassword: next } = input;
  if (current === undefined && next === undefined) {
    return undefined;
  }
  if (current === undefined || next === undefined) {
    throw new ValidationError('Para cambiar tu contraseña, ingresa la actual y la nueva.');
  }
  assertPasswordPolicy(next);
  return { current, next };
}

export class UpdateProfileUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute(userId: string, input: UpdateProfileInput): Promise<UpdatedProfile> {
    // Todo se valida antes de guardar: o se aplican todos los cambios o ninguno
    const fullName = input.fullName === undefined ? undefined : FullName.create(input.fullName);
    const email = input.email === undefined ? undefined : Email.create(input.email);
    const passwordChange = parsePasswordChange(input);
    if (!fullName && !email && !passwordChange) {
      throw new ValidationError('Indica al menos un dato para actualizar.');
    }

    const original = await this.deps.patients.findById(userId);
    if (!original) {
      throw new UnauthenticatedError();
    }

    let updated = original;
    if (fullName) updated = updated.changeFullName(fullName);
    if (email) updated = updated.changeEmail(email);
    if (passwordChange) {
      const newHash = await this.replacePassword(passwordChange, original.passwordHash);
      updated = updated.changePasswordHash(newHash);
    }

    const found = await this.deps.patients.update(original, updated);
    if (!found) {
      throw new UnauthenticatedError();
    }
    return {
      updated: true,
      user: { fullName: updated.fullName.value, email: updated.email.value },
    };
  }

  private async replacePassword(change: PasswordChange, currentHash: string): Promise<string> {
    if (!(await this.deps.passwordHasher.verify(change.current, currentHash))) {
      // 400 y no 401: la sesión sigue siendo válida
      throw new AppError(
        'VALIDATION',
        'INVALID_CURRENT_PASSWORD',
        'La contraseña actual no es correcta.'
      );
    }
    return this.deps.passwordHasher.hash(change.next);
  }
}
