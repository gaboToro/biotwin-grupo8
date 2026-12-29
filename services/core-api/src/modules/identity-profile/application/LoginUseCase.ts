import { AppError } from '../../../shared/errors/AppError';
import { Email } from '../domain/Email';
import { ValidationError } from '../domain/errors';
import type { IPatientRepository } from '../domain/IPatientRepository';
import { NationalId } from '../domain/NationalId';
import type { PatientAccount } from '../domain/PatientAccount';
import { createAuthSession, type AuthSession } from './authSession';
import type { PasswordHasher, TokenIssuer } from './ports';

interface Dependencies {
  patients: IPatientRepository;
  passwordHasher: PasswordHasher;
  tokenIssuer: TokenIssuer;
}

export class LoginUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { identifier: string; password: string }): Promise<AuthSession> {
    const account = await this.findAccount(input.identifier);
    // Se compara siempre, exista o no la cuenta, para no revelarlo por el tiempo de respuesta
    const matches = await this.deps.passwordHasher.verify(input.password, account?.passwordHash);
    if (!account || !matches) {
      throw new AppError(
        'UNAUTHORIZED',
        'INVALID_CREDENTIALS',
        'El correo, la cédula o la contraseña no son correctos.'
      );
    }
    return createAuthSession(account, this.deps.tokenIssuer);
  }

  private findAccount(identifier: string): Promise<PatientAccount | undefined> {
    const { patients } = this.deps;
    try {
      return identifier.includes('@')
        ? patients.findByEmail(Email.create(identifier))
        : patients.findByNationalId(NationalId.create(identifier));
    } catch (error) {
      if (error instanceof ValidationError) {
        throw new ValidationError('Ingresa un correo válido o una cédula de 10 dígitos.');
      }
      throw error;
    }
  }
}
