import { DatabaseError, type Pool } from 'pg';
import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import type { DailyActivity } from '../domain/DailyActivity';
import type { IActivityRepository, StepsByDate } from '../domain/IActivityRepository';

const FOREIGN_KEY_VIOLATION = '23503';
const PATIENT_CONSTRAINT = 'daily_activity_logs_patient_id_fkey';

export class PostgresActivityRepository implements IActivityRepository {
  constructor(private readonly pool: Pool) {}

  // Una sola sentencia: dos envíos simultáneos no se pisan
  async save(patientId: string, { date, steps, sleepHours }: DailyActivity): Promise<void> {
    try {
      await this.pool.query(
        `INSERT INTO daily_activity_logs (patient_id, log_date, steps, sleep_hours)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (patient_id, log_date) DO UPDATE SET
           steps = GREATEST(daily_activity_logs.steps, EXCLUDED.steps),
           sleep_hours = COALESCE(EXCLUDED.sleep_hours, daily_activity_logs.sleep_hours)`,
        [patientId, date, steps, sleepHours]
      );
    } catch (error) {
      // El token sigue siendo válido, pero la cuenta fue eliminada
      throw isMissingPatient(error) ? new UnauthenticatedError({ cause: error }) : error;
    }
  }

  async findSteps(patientId: string, from: string, to: string): Promise<StepsByDate> {
    // to_char evita que pg convierta la fecha a un Date local, que podría cambiar de día
    const { rows } = await this.pool.query<{ log_date: string; steps: number }>(
      `SELECT to_char(log_date, 'YYYY-MM-DD') AS log_date, steps
       FROM daily_activity_logs
       WHERE patient_id = $1 AND daily_activity_logs.log_date BETWEEN $2 AND $3`,
      [patientId, from, to]
    );
    return Object.fromEntries(rows.map((row) => [row.log_date, row.steps]));
  }
}

function isMissingPatient(error: unknown): boolean {
  return (
    error instanceof DatabaseError &&
    error.code === FOREIGN_KEY_VIOLATION &&
    error.constraint === PATIENT_CONSTRAINT
  );
}
