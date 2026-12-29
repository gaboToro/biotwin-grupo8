import type { PasswordHasher } from '../../src/modules/identity-profile/application/ports';
import type { Email } from '../../src/modules/identity-profile/domain/Email';
import { AccountAlreadyExistsError } from '../../src/modules/identity-profile/domain/errors';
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

  async findByEmail(email: Email) {
    return this.accounts.find((account) => account.email.value === email.value);
  }

  async findByNationalId(nationalId: NationalId) {
    return this.accounts.find((account) => account.nationalId.value === nationalId.value);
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
