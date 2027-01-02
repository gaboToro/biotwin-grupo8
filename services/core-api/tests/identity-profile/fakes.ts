import type { PasswordHasher } from '../../src/modules/identity-profile/application/ports';
import type { Email } from '../../src/modules/identity-profile/domain/Email';
import type { BodyMetrics } from '../../src/modules/identity-profile/domain/BodyMetrics';
import {
  AccountAlreadyExistsError,
  EmailNotAvailableError,
} from '../../src/modules/identity-profile/domain/errors';
import type { IBodyMetricsRepository } from '../../src/modules/identity-profile/domain/IBodyMetricsRepository';
import type { IPatientRepository } from '../../src/modules/identity-profile/domain/IPatientRepository';
import type { NationalId } from '../../src/modules/identity-profile/domain/NationalId';
import type { PatientAccount } from '../../src/modules/identity-profile/domain/PatientAccount';

export class InMemoryPatientRepository implements IPatientRepository {
  readonly accounts: PatientAccount[] = [];

  async add(account: PatientAccount): Promise<void> {
    const duplicated = this.accounts.some(
      ({ email, nationalId }) =>
        email.value === account.email.value || nationalId.value === account.nationalId.value
    );
    if (duplicated) {
      throw new AccountAlreadyExistsError();
    }
    this.accounts.push(account);
  }

  async update(original: PatientAccount, updated: PatientAccount): Promise<boolean> {
    const index = this.accounts.findIndex((account) => account.id === original.id);
    if (index === -1) return false;
    const taken = this.accounts.some(
      ({ id, email }) => id !== updated.id && email.value === updated.email.value
    );
    if (taken) {
      throw new EmailNotAvailableError();
    }
    this.accounts[index] = updated;
    return true;
  }

  async exists(id: string): Promise<boolean> {
    return this.accounts.some((account) => account.id === id);
  }

  async delete(id: string): Promise<boolean> {
    const index = this.accounts.findIndex((account) => account.id === id);
    return index !== -1 && this.accounts.splice(index, 1).length === 1;
  }

  async findById(id: string) {
    return this.accounts.find((account) => account.id === id);
  }

  async findByEmail(email: Email) {
    return this.accounts.find((account) => account.email.value === email.value);
  }

  async findByNationalId(nationalId: NationalId) {
    return this.accounts.find((account) => account.nationalId.value === nationalId.value);
  }
}

export class InMemoryBodyMetricsRepository implements IBodyMetricsRepository {
  readonly byPatient = new Map<string, BodyMetrics[]>();

  async findRecent(patientId: string, limit: number) {
    return (this.byPatient.get(patientId) ?? []).slice(0, limit);
  }
}

// Hash instantáneo para no pagar el costo de scrypt en cada prueba
export class FakePasswordHasher implements PasswordHasher {
  readonly hash = jest.fn(async (password: string) => `hashed:${password}`);
  readonly verify = jest.fn(
    async (password: string, hash: string | undefined) => hash === `hashed:${password}`
  );
}

export const registration = {
  fullName: 'María Castro',
  nationalId: '1724589103',
  email: 'maria.castro@salud.ec',
  password: 'Password123!',
  lopdpAccepted: true,
};
