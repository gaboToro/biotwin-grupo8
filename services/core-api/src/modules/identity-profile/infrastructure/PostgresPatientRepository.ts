import { DatabaseError, type Pool } from 'pg';
import { ConsentRecord } from '../domain/ConsentRecord';
import { Email } from '../domain/Email';
import { AccountAlreadyExistsError } from '../domain/errors';
import { FullName } from '../domain/FullName';
import type { IPatientRepository } from '../domain/IPatientRepository';
import { NationalId } from '../domain/NationalId';
import { PatientAccount, type PlanTier } from '../domain/PatientAccount';

const UNIQUE_VIOLATION = '23505';
const IDENTITY_CONSTRAINTS = ['patients_email_key', 'patients_national_id_key'];

interface PatientRow {
  id: string;
  full_name: string;
  national_id: string;
  email: string;
  password_hash: string;
  plan_tier: PlanTier;
  policy_version: string;
  accepted_at: Date;
}

// Incluye el consentimiento más reciente
const SELECT_PATIENT = `
  SELECT p.id, p.full_name, p.national_id, p.email, p.password_hash, p.plan_tier,
         c.policy_version, c.accepted_at
  FROM patients p
  JOIN patient_consents c ON c.patient_id = p.id`;
const LATEST_CONSENT = 'ORDER BY c.accepted_at DESC LIMIT 1';

export class PostgresPatientRepository implements IPatientRepository {
  constructor(private readonly pool: Pool) {}

  async add(account: PatientAccount): Promise<void> {
    const client = await this.pool.connect();
    let connectionError: Error | undefined;
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO patients (id, full_name, national_id, email, password_hash, plan_tier)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          account.id,
          account.fullName.value,
          account.nationalId.value,
          account.email.value,
          account.passwordHash,
          account.planTier,
        ]
      );
      await client.query(
        `INSERT INTO patient_consents (patient_id, policy_version, accepted_at)
         VALUES ($1, $2, $3)`,
        [account.id, account.consent.policyVersion, account.consent.acceptedAt]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch((rollbackError: Error) => {
        connectionError = rollbackError;
      });
      throw isDuplicatedIdentity(error) ? new AccountAlreadyExistsError({ cause: error }) : error;
    } finally {
      // Si falló el ROLLBACK, la conexión se descarta en lugar de volver al pool
      client.release(connectionError);
    }
  }

  findByEmail(email: Email): Promise<PatientAccount | undefined> {
    return this.findOne(`${SELECT_PATIENT} WHERE p.email = $1 ${LATEST_CONSENT}`, email.value);
  }

  findByNationalId(nationalId: NationalId): Promise<PatientAccount | undefined> {
    return this.findOne(
      `${SELECT_PATIENT} WHERE p.national_id = $1 ${LATEST_CONSENT}`,
      nationalId.value
    );
  }

  private async findOne(sql: string, value: string): Promise<PatientAccount | undefined> {
    const { rows } = await this.pool.query<PatientRow>(sql, [value]);
    return rows[0] && toAccount(rows[0]);
  }
}

function isDuplicatedIdentity(error: unknown): boolean {
  return (
    error instanceof DatabaseError &&
    error.code === UNIQUE_VIOLATION &&
    IDENTITY_CONSTRAINTS.includes(error.constraint ?? '')
  );
}

function toAccount(row: PatientRow): PatientAccount {
  return PatientAccount.restore({
    id: row.id,
    fullName: FullName.create(row.full_name),
    nationalId: NationalId.create(row.national_id),
    email: Email.create(row.email),
    passwordHash: row.password_hash,
    planTier: row.plan_tier,
    consent: ConsentRecord.restore(row.policy_version, row.accepted_at),
  });
}
