import { DatabaseError, type Pool } from 'pg';
import { withTransaction } from '../../../shared/database/withTransaction';
import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import type { IRewardVoucherRepository } from '../domain/IRewardVoucherRepository';
import type { RewardVoucher } from '../domain/RewardVoucher';

const FOREIGN_KEY_VIOLATION = '23503';
const PATIENT_CONSTRAINT = 'reward_vouchers_patient_id_fkey';

// Muy por encima del tiempo máximo de envío: pasado este plazo, el proceso se cayó a mitad
const PENDING_TTL_MS = 2 * 60 * 1000;

export class PostgresRewardVoucherRepository implements IRewardVoucherRepository {
  constructor(private readonly pool: Pool) {}

  async reserve(
    voucher: RewardVoucher,
    check: (redeemedRewardIds: string[]) => void
  ): Promise<void> {
    const { id, patientId, rewardId, code, weekStart, createdAt, expiresAt } = voucher;
    try {
      await withTransaction(this.pool, async (client) => {
        // Sentencia aparte: la consulta siguiente ya ve lo que confirmó el canje anterior
        await client.query(`SELECT pg_advisory_xact_lock(hashtextextended('reward:' || $1, 0))`, [
          patientId,
        ]);
        await client.query(
          `DELETE FROM reward_vouchers
           WHERE patient_id = $1 AND status = 'PENDING' AND created_at < $2`,
          [patientId, new Date(createdAt.getTime() - PENDING_TTL_MS)]
        );
        const { rows } = await client.query<{ reward_id: string }>(
          'SELECT reward_id FROM reward_vouchers WHERE patient_id = $1 AND week_start = $2',
          [patientId, weekStart]
        );
        check(rows.map((row) => row.reward_id));
        await client.query(
          `INSERT INTO reward_vouchers
             (id, patient_id, reward_id, code, week_start, status, created_at, expires_at)
           VALUES ($1, $2, $3, $4, $5, 'PENDING', $6, $7)`,
          [id, patientId, rewardId, code, weekStart, createdAt, expiresAt]
        );
      });
    } catch (error) {
      // El token sigue siendo válido, pero la cuenta fue eliminada
      throw isMissingPatient(error) ? new UnauthenticatedError({ cause: error }) : error;
    }
  }

  async markSent(voucherId: string): Promise<void> {
    await this.pool.query(`UPDATE reward_vouchers SET status = 'SENT' WHERE id = $1`, [voucherId]);
  }

  async release(voucherId: string): Promise<void> {
    await this.pool.query(`DELETE FROM reward_vouchers WHERE id = $1 AND status = 'PENDING'`, [
      voucherId,
    ]);
  }
}

function isMissingPatient(error: unknown): boolean {
  return (
    error instanceof DatabaseError &&
    error.code === FOREIGN_KEY_VIOLATION &&
    error.constraint === PATIENT_CONSTRAINT
  );
}
