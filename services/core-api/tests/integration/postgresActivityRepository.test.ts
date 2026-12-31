import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { DailyActivity } from '../../src/modules/activity-rewards/domain/DailyActivity';
import { PostgresActivityRepository } from '../../src/modules/activity-rewards/infrastructure/PostgresActivityRepository';
import { createPool } from '../../src/shared/database/pool';
import { getTestDatabaseUrl } from './testDatabase';

const TODAY = '2026-12-30';

describe('PostgresActivityRepository', () => {
  let pool: Pool;
  let repository: PostgresActivityRepository;
  let patientId: string;

  beforeAll(() => {
    pool = createPool(getTestDatabaseUrl());
    repository = new PostgresActivityRepository(pool);
  });
  beforeEach(async () => {
    await pool.query('TRUNCATE patients CASCADE');
    patientId = await addPatient('1724589103', 'maria@salud.ec');
  });
  afterAll(() => pool.end());

  async function addPatient(nationalId: string, email: string): Promise<string> {
    const id = randomUUID();
    await pool.query(
      `INSERT INTO patients (id, full_name, national_id, email, password_hash)
       VALUES ($1, 'María Castro', $2, $3, 'hash')`,
      [id, nationalId, email]
    );
    return id;
  }

  const save = (steps: number, sleepHours: number | null = null, date = TODAY, owner = patientId) =>
    repository.save(owner, DailyActivity.create({ date, steps, sleepHours }, TODAY));
  const readRows = async () =>
    (await pool.query('SELECT steps, sleep_hours FROM daily_activity_logs')).rows;

  it('no duplica el día ni reduce los pasos', async () => {
    await save(5000);
    await save(7000);
    await save(3000);
    expect(await readRows()).toEqual([{ steps: 7000, sleep_hours: null }]);
  });

  it('conserva el mayor con envíos simultáneos', async () => {
    await Promise.all([1000, 9000, 4000, 8999, 2000, 0].map((steps) => save(steps)));
    expect(await readRows()).toEqual([{ steps: 9000, sleep_hours: null }]);
  });

  it('un null posterior no borra el sueño, y un valor nuevo lo reemplaza', async () => {
    await save(100, 7.25);
    await save(200);
    expect(await readRows()).toEqual([{ steps: 200, sleep_hours: '7.25' }]);
    await save(100, 8);
    expect(await readRows()).toEqual([{ steps: 200, sleep_hours: '8.00' }]);
  });

  it('devuelve los pasos del rango, con la fecha sin cambiar de día', async () => {
    await save(1, null, '2026-12-27');
    await save(2, null, '2026-12-28');
    await save(3, null, '2026-12-30');
    await expect(repository.findSteps(patientId, '2026-12-28', '2027-01-03')).resolves.toEqual({
      '2026-12-28': 2,
      '2026-12-30': 3,
    });
  });

  it('separa los pasos de cada paciente', async () => {
    const otherId = await addPatient('0912345675', 'ana@salud.ec');
    await save(5000);
    await save(100, null, TODAY, otherId);
    await expect(repository.findSteps(patientId, TODAY, TODAY)).resolves.toEqual({ [TODAY]: 5000 });
    await expect(repository.findSteps(otherId, TODAY, TODAY)).resolves.toEqual({ [TODAY]: 100 });
  });

  it('da error de sesión si la cuenta ya no existe', async () => {
    await expect(save(100, null, TODAY, randomUUID())).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });
  });

  it('se borra junto con el paciente', async () => {
    await save(100);
    await pool.query('DELETE FROM patients');
    expect(await readRows()).toEqual([]);
  });

  it.each([
    ['pasos negativos', '-1, NULL'],
    ['demasiados pasos', '100001, NULL'],
    ['demasiadas horas de sueño', '0, 24.5'],
  ])('la base rechaza %s', async (_name, values) => {
    await expect(
      pool.query(`INSERT INTO daily_activity_logs VALUES ($1, '2026-12-30', ${values})`, [patientId])
    ).rejects.toMatchObject({ code: '23514' });
  });
});
