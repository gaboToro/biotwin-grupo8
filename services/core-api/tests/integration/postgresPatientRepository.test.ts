import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { RegisterPatientUseCase } from '../../src/modules/identity-profile/application/RegisterPatientUseCase';
import { ConsentRecord } from '../../src/modules/identity-profile/domain/ConsentRecord';
import { Email } from '../../src/modules/identity-profile/domain/Email';
import { FullName } from '../../src/modules/identity-profile/domain/FullName';
import { NationalId } from '../../src/modules/identity-profile/domain/NationalId';
import { PatientAccount } from '../../src/modules/identity-profile/domain/PatientAccount';
import { PostgresPatientRepository } from '../../src/modules/identity-profile/infrastructure/PostgresPatientRepository';
import { createPool } from '../../src/shared/database/pool';
import { FakePasswordHasher, registration } from '../identity-profile/fakes';
import { getTestDatabaseUrl } from './testDatabase';

const ACCEPTED_AT = new Date('2026-12-29T10:00:00.123Z');

function buildAccount(overrides: { nationalId?: string; email?: string; id?: string } = {}) {
  return PatientAccount.register({
    id: overrides.id ?? randomUUID(),
    fullName: FullName.create("María O'Brien"),
    nationalId: NationalId.create(overrides.nationalId ?? '1724589103'),
    email: Email.create(overrides.email ?? 'maria.castro@salud.ec'),
    passwordHash: 'hash-de-prueba',
    consent: ConsentRecord.accept(true, ACCEPTED_AT),
  });
}

describe('PostgresPatientRepository', () => {
  let pool: Pool;
  let repository: PostgresPatientRepository;

  beforeAll(() => {
    pool = createPool(getTestDatabaseUrl());
    repository = new PostgresPatientRepository(pool);
  });
  beforeEach(() => pool.query('TRUNCATE patients CASCADE'));
  afterAll(() => pool.end());

  const count = async (table: 'patients' | 'patient_consents') =>
    (await pool.query(`SELECT 1 FROM ${table}`)).rowCount;

  it('guarda y recupera la cuenta por correo y por cédula', async () => {
    const account = buildAccount();
    await repository.add(account);
    await expect(repository.findByEmail(account.email)).resolves.toEqual(account);
    await expect(repository.findByNationalId(account.nationalId)).resolves.toEqual(account);
  });

  it('devuelve undefined si la cuenta no existe', async () => {
    await expect(repository.findByEmail(Email.create('no@salud.ec'))).resolves.toBeUndefined();
  });

  it.each([
    ['correo', { nationalId: '0912345678' }],
    ['cédula', { email: 'otra@salud.ec' }],
  ])('rechaza %s duplicado sin dejar datos a medias', async (_name, override) => {
    await repository.add(buildAccount());
    await expect(repository.add(buildAccount(override))).rejects.toMatchObject({
      code: 'ACCOUNT_ALREADY_EXISTS',
    });
    expect(await count('patients')).toBe(1);
    expect(await count('patient_consents')).toBe(1);
  });

  it('no guarda al paciente si falla su consentimiento', async () => {
    const account = buildAccount();
    const broken = Object.create(account, {
      consent: { value: { policyVersion: null, acceptedAt: ACCEPTED_AT } },
    }) as PatientAccount;
    await expect(repository.add(broken)).rejects.toThrow();
    expect(await count('patients')).toBe(0);
  });

  it('borra el consentimiento junto con el paciente', async () => {
    await repository.add(buildAccount());
    await pool.query('DELETE FROM patients');
    expect(await count('patient_consents')).toBe(0);
  });

  it('con registros simultáneos solo uno tiene éxito y el resto recibe el conflicto', async () => {
    const register = new RegisterPatientUseCase({
      patients: repository,
      passwordHasher: new FakePasswordHasher(),
      tokenIssuer: { issue: () => 'token' },
      now: () => new Date(),
      generateId: randomUUID,
    });
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () => register.execute(registration))
    );
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(rejected).toHaveLength(7);
    for (const { reason } of rejected) {
      expect(reason).toMatchObject({ code: 'ACCOUNT_ALREADY_EXISTS' });
    }
    expect(await count('patients')).toBe(1);
  });
});
