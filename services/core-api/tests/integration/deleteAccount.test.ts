import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import request from 'supertest';
import { buildApiRouter } from '../../src/buildApiRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { parseEnv } from '../../src/shared/config/env';
import { createPool } from '../../src/shared/database/pool';
import { FakeRedis } from '../digital-twin/twinFakes';
import { registration } from '../identity-profile/fakes';
import { buildTestApp } from '../testApp';
import { getTestDatabaseUrl } from './testDatabase';

const OTHER = { ...registration, fullName: 'Luis Vera', nationalId: '0912345678', email: 'luis@salud.ec' };
const PATIENT_TABLES = [
  'biomarker_readings',
  'body_metrics',
  'daily_activity_logs',
  'medical_exams',
  'patient_consents',
  'patients',
  'reward_vouchers',
];
const PROTECTED_ROUTES = [
  ['get', '/api/profile/me'],
  ['post', '/api/subscription/upgrade'],
  ['get', '/api/exams'],
  ['get', '/api/twin/summary'],
  ['get', '/api/activity/plan'],
  ['post', '/api/rewards/redeem'],
  ['delete', '/api/profile/me'],
] as const;

// Las rutas reales del servicio, con PostgreSQL real y Redis en memoria
describe('Eliminación de cuenta', () => {
  let pool: Pool;
  let redis: FakeRedis;
  let app: ReturnType<typeof buildTestApp>;
  let logs: jest.SpyInstance[];

  const config = parseEnv({
    JWT_SECRET: 'clave-de-prueba-con-mas-de-32-caracteres',
    DATABASE_URL: getTestDatabaseUrl(),
    REDIS_URL: 'redis://localhost:6379',
    AI_RAG_INTERNAL_URL: 'http://127.0.0.1:1',
  });

  beforeAll(() => {
    pool = createPool(getTestDatabaseUrl());
  });
  beforeEach(async () => {
    logs = (['error', 'warn', 'info', 'log'] as const).map((level) =>
      jest.spyOn(console, level).mockImplementation(() => undefined)
    );
    await pool.query('TRUNCATE patients CASCADE');
    redis = new FakeRedis();
    app = buildTestApp({ apiRouter: buildApiRouter(config, pool, redis) });
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  afterAll(() => pool.end());

  async function signUp(data: object) {
    const { body } = await request(app).post('/api/auth/register').send(data);
    return { id: body.user.id as string, auth: `Bearer ${body.token}` };
  }

  // Una fila en cada tabla y una clave en cada caché
  async function addData(id: string) {
    const examId = randomUUID();
    const queries: Array<[string, unknown[]]> = [
      [
        `INSERT INTO body_metrics (patient_id, measured_on, weight_kg, body_fat_pct, muscle_mass_pct, bmi)
         VALUES ($1, '2026-12-28', 70, 20, 40, 23)`,
        [id],
      ],
      [
        `INSERT INTO medical_exams (id, patient_id, file_name, file_type, uploaded_at)
         VALUES ($2, $1, 'examen.pdf', 'PDF', now())`,
        [id, examId],
      ],
      [
        `INSERT INTO biomarker_readings (exam_id, code, value, unit)
         VALUES ($1, 'GLUCOSE', 90, 'mg/dL')`,
        [examId],
      ],
      [`INSERT INTO daily_activity_logs (patient_id, log_date, steps) VALUES ($1, '2026-12-28', 8000)`, [id]],
      [
        `INSERT INTO reward_vouchers
         VALUES ($2, $1, 'rew-andar-10', $3, '2026-12-28', 'SENT', now(), now() + interval '30 days')`,
        [id, randomUUID(), `BT-${id.slice(0, 8)}`],
      ],
    ];
    for (const [sql, values] of queries) {
      await pool.query(sql, values);
    }
    redis.values.set(`activity:week:${id}`, '{}');
    redis.values.set(`twin:summary:${id}`, '{}');
  }

  const snapshot = async () =>
    Object.fromEntries(
      await Promise.all(
        PATIENT_TABLES.map(async (table) => {
          const { rows } = await pool.query(`SELECT to_jsonb(t) AS data FROM ${table} t`);
          return [table, rows.map(({ data }) => data)] as const;
        })
      )
    );
  const remove = (auth: string) => request(app).delete('/api/profile/me').set('Authorization', auth);

  it('no deja ninguna fila ni clave del paciente y conserva todo lo de otro', async () => {
    const luis = await signUp(OTHER);
    await addData(luis.id);
    const onlyLuis = await snapshot();
    const maria = await signUp(registration);
    await addData(maria.id);
    for (const rows of Object.values(await snapshot())) {
      expect(rows).toHaveLength(2);
    }

    const response = await remove(maria.auth);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ deleted: true });
    expect(await snapshot()).toEqual(onlyLuis);
    expect([...redis.values.keys()].sort()).toEqual([
      `activity:week:${luis.id}`,
      `twin:summary:${luis.id}`,
    ]);
    const output = JSON.stringify(logs.map((spy) => spy.mock.calls));
    expect(output).not.toMatch(new RegExp(`${registration.email}|${registration.nationalId}|María`));
  });

  it('el token anterior deja de funcionar en todas las rutas protegidas', async () => {
    const maria = await signUp(registration);
    await remove(maria.auth);
    for (const [method, path] of PROTECTED_ROUTES) {
      const response = await request(app)[method](path).set('Authorization', maria.auth);
      expect([path, response.status, response.body.code]).toEqual([path, 401, 'UNAUTHENTICATED']);
    }
  });

  it('de dos solicitudes simultáneas solo una elimina la cuenta', async () => {
    const maria = await signUp(registration);
    const responses = await Promise.all([remove(maria.auth), remove(maria.auth)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 401]);
  });

  it('termina bien con Redis caído', async () => {
    const maria = await signUp(registration);
    redis.del.mockRejectedValue(new Error('sin conexión'));
    expect((await remove(maria.auth)).status).toBe(200);
    expect((await snapshot()).patients).toEqual([]);
  });

  it('si PostgreSQL falla no borra nada, ni en Redis', async () => {
    const maria = await signUp(registration);
    await addData(maria.id);
    const before = await snapshot();
    // Falla al final de la cascada, cuando ya se borraron otras filas
    await pool.query(`
      CREATE FUNCTION fail_delete() RETURNS trigger LANGUAGE plpgsql
        AS $$ BEGIN RAISE EXCEPTION 'fallo de prueba'; END $$;
      CREATE TRIGGER fail_delete BEFORE DELETE ON reward_vouchers
        FOR EACH ROW EXECUTE FUNCTION fail_delete()`);
    try {
      expect((await remove(maria.auth)).status).toBe(500);
    } finally {
      await pool.query('DROP FUNCTION fail_delete CASCADE');
    }
    expect(await snapshot()).toEqual(before);
    expect(redis.values.size).toBe(2);
  });

  it('permite registrarse otra vez con la misma cédula y correo, sin datos anteriores', async () => {
    const first = await signUp(registration);
    await addData(first.id);
    await remove(first.auth);
    const second = await signUp(registration);
    expect(second.id).not.toBe(first.id);
    const exams = await request(app).get('/api/exams').set('Authorization', second.auth);
    expect(exams.status).toBe(200);
    expect(JSON.stringify(exams.body)).not.toContain('examen.pdf');
    expect((await snapshot()).daily_activity_logs).toEqual([]);
  });

  it('un token firmado de una cuenta inexistente no sirve', async () => {
    const token = new JwtService(config.jwt).issue(randomUUID());
    expect((await remove(`Bearer ${token}`)).status).toBe(401);
  });

  // Una tabla futura no puede dejar datos olvidados
  it('toda clave foránea que lleva a patients se borra en cascada', async () => {
    const { rows } = await pool.query<{ child: string; on_delete: string }>(`
      WITH RECURSIVE dependents AS (
        SELECT conrelid, confrelid, confdeltype FROM pg_constraint
        WHERE contype = 'f' AND confrelid = 'patients'::regclass
        UNION
        SELECT c.conrelid, c.confrelid, c.confdeltype FROM pg_constraint c
        JOIN dependents d ON c.confrelid = d.conrelid
        WHERE c.contype = 'f'
      )
      SELECT conrelid::regclass::text AS child, confdeltype AS on_delete FROM dependents`);
    expect(rows.filter(({ on_delete }) => on_delete !== 'c')).toEqual([]);
    // Si falta una tabla aquí, agrégala también a las pruebas de este archivo
    expect([...new Set(rows.map(({ child }) => child)), 'patients'].sort()).toEqual(PATIENT_TABLES);
  });
});
