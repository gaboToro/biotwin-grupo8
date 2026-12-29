import type { Pool } from 'pg';
import { BodyMetrics } from '../domain/BodyMetrics';
import type { IBodyMetricsRepository } from '../domain/IBodyMetricsRepository';

// pg entrega numeric como texto, para no perder precisión
interface BodyMetricsRow {
  measured_on: string;
  weight_kg: string;
  body_fat_pct: string;
  muscle_mass_pct: string;
  bmi: string;
}

export class PostgresBodyMetricsRepository implements IBodyMetricsRepository {
  constructor(private readonly pool: Pool) {}

  async findRecent(patientId: string, limit: number): Promise<BodyMetrics[]> {
    // to_char evita que pg convierta la fecha a un Date local, que podría cambiar de día
    const { rows } = await this.pool.query<BodyMetricsRow>(
      `SELECT to_char(measured_on, 'YYYY-MM-DD') AS measured_on,
              weight_kg, body_fat_pct, muscle_mass_pct, bmi
       FROM body_metrics
       WHERE patient_id = $1
       ORDER BY body_metrics.measured_on DESC
       LIMIT $2`,
      [patientId, limit]
    );
    return rows.map((row) =>
      BodyMetrics.create({
        measuredOn: row.measured_on,
        weightKg: Number(row.weight_kg),
        bodyFatPct: Number(row.body_fat_pct),
        muscleMassPct: Number(row.muscle_mass_pct),
        bmi: Number(row.bmi),
      })
    );
  }
}
