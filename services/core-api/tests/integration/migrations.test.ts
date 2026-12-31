import type { Pool } from 'pg';
import { createPool } from '../../src/shared/database/pool';
import { getTestDatabaseUrl, migrate } from './testDatabase';

describe('Migraciones', () => {
  let pool: Pool;
  beforeAll(() => {
    pool = createPool(getTestDatabaseUrl());
  });
  afterAll(() => pool.end());

  const appliedCount = async () =>
    (await pool.query('SELECT 1 FROM core_api_migrations')).rowCount ?? 0;
  const businessTables = async () => {
    const { rows } = await pool.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> 'core_api_migrations'
       ORDER BY tablename`
    );
    return rows.map((row) => row.tablename);
  };

  it('se revierten por completo y se vuelven a aplicar', async () => {
    const applied = await appliedCount();
    const tables = await businessTables();
    expect(tables).toEqual(
      expect.arrayContaining([
        'biomarker_readings',
        'body_metrics',
        'daily_activity_logs',
        'medical_exams',
        'patient_consents',
        'patients',
        'reward_vouchers',
      ])
    );

    for (let i = 0; i < applied; i += 1) migrate('down');
    expect(await businessTables()).toEqual([]);

    migrate('up');
    expect(await appliedCount()).toBe(applied);
    expect(await businessTables()).toEqual(tables);
  });
});
