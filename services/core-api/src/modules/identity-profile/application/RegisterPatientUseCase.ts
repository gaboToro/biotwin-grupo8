import { ConsentRecord } from '../domain/ConsentRecord';
import { Email } from '../domain/Email';
import { FullName } from '../domain/FullName';
import type { IPatientRepository } from '../domain/IPatientRepository';
import { NationalId } from '../domain/NationalId';
import { assertPasswordPolicy } from '../domain/passwordPolicy';
import { PatientAccount } from '../domain/PatientAccount';
import { createAuthSession, type AuthSession } from './authSession';
import type { PasswordHasher, TokenIssuer } from './ports';

export interface RegisterPatientInput {
  fullName: string;
  nationalId: string;
  email: string;
  password: string;
  lopdpAccepted: boolean;
}

interface Dependencies {
  patients: IPatientRepository;
  passwordHasher: PasswordHasher;
  tokenIssuer: TokenIssuer;
  now: () => Date;
  generateId: () => string;
}

export class RegisterPatientUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: RegisterPatientInput): Promise<AuthSession> {
    // Todo se valida antes de calcular el hash, que es costoso
    const fullName = FullName.create(input.fullName);
    const nationalId = NationalId.create(input.nationalId);
    const email = Email.create(input.email);
    assertPasswordPolicy(input.password);
    const consent = ConsentRecord.accept(input.lopdpAccepted, this.deps.now());

    const account = PatientAccount.register({
      id: this.deps.generateId(),
      fullName,
      nationalId,
      email,
      passwordHash: await this.deps.passwordHasher.hash(input.password),
      consent,
    });
    await this.deps.patients.add(account);
    return createAuthSession(account, this.deps.tokenIssuer);
  }
}
