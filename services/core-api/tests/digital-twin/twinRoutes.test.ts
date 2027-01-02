import { Router } from 'express';
import request from 'supertest';
import { createApiRouter } from '../../src/apiRouter';
import { twinUnavailable } from '../../src/modules/digital-twin/application/errors';
import { GetTwinSummaryUseCase } from '../../src/modules/digital-twin/application/GetTwinSummaryUseCase';
import type { TwinZones } from '../../src/modules/digital-twin/domain/bodyZones';
import type { TwinInput, TwinReading } from '../../src/modules/digital-twin/domain/twinInput';
import { RedisTwinCache } from '../../src/modules/digital-twin/infrastructure/RedisTwinCache';
import { createTwinRouter } from '../../src/modules/digital-twin/infrastructure/twinRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { createRequireAuth } from '../../src/shared/auth/requireAuth';
import { buildTestApp } from '../testApp';
import { allZones, FakeRedis, NOW, reading } from './twinFakes';

const ANA = '3f0c1a52-6f0e-4a53-9d53-0d9a0f3c8b11';
const LUIS = '8b1d7c0e-2f43-4c1b-a0a5-6f2f1f0c9d22';
const KEY = `twin:summary:${ANA}`;

function setup() {
  const tokens = new JwtService({
    secret: 'clave-de-prueba-con-mas-de-32-caracteres',
    expiresIn: '7d',
  });
  const readings = new Map<string, TwinReading[]>();
  const steps = new Map<string, Record<string, number>>();
  const redis = new FakeRedis();
  const evaluate = jest.fn<Promise<TwinZones>, [TwinInput]>(async () => allZones());
  const cache = new RedisTwinCache(redis, { timeoutMs: 50 });
  const exists = jest.fn<Promise<boolean>, [string]>(async () => true);
  const getTwinSummary = new GetTwinSummaryUseCase({
    readings: { findAll: async (patientId) => readings.get(patientId) ?? [] },
    dailySteps: {
      find: async (patientId, from, to) =>
        Object.fromEntries(
          Object.entries(steps.get(patientId) ?? {}).filter(([date]) => date >= from && date <= to)
        ),
    },
    evaluator: { evaluate },
    cache,
    accounts: { exists },
    now: () => NOW,
  });
  const app = buildTestApp({
    apiRouter: createApiRouter({
      authRouter: Router(),
      requireAuth: createRequireAuth(tokens, async () => true),
      protectedRouters: { '/twin': createTwinRouter({ getTwinSummary }) },
    }),
  });
  const get = (patientId = ANA) =>
    request(app)
      .get('/api/twin/summary')
      .set('Authorization', `Bearer ${tokens.issue(patientId)}`);
  return { app, readings, steps, redis, evaluate, cache, exists, get };
}

describe('GET /api/twin/summary', () => {
  let logSpy: jest.SpyInstance;
  beforeEach(() => {
    logSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => logSpy.mockRestore());

  it('devuelve las zonas con datos, sin cambiar lo que dijo la IA', async () => {
    const { readings, evaluate, get } = setup();
    readings.set(ANA, [reading('GLUCOSE', 114), reading('BP', '118/76', '2026-01-10T15:00:00Z')]);
    const metabolism = {
      status: 'HIGH',
      summary: 'Texto  tal cual ',
      habits: [],
      ethicalAlert: 'Consulta a tu médico.',
      requiresDoctor: true,
    } as const;
    evaluate.mockResolvedValueOnce(allZones({ METABOLISM: { ...metabolism, habits: [] } }));
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual({
      lastUpdated: '2026-11-14',
      clinicSourceLabel: 'Datos de tu examen del 14 nov 2026',
      zones: [
        allZones()[0],
        { zone: 'METABOLISM', label: 'Metabolismo', ...metabolism },
      ],
    });
  });

  it('sin exámenes ni pasos responde vacío y no llama a la IA', async () => {
    const { evaluate, redis, get } = setup();
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      lastUpdated: null,
      clinicSourceLabel: 'Sube tu primer examen para conocer tu gemelo digital',
      zones: [],
    });
    expect(evaluate).not.toHaveBeenCalled();
    expect(redis.get).not.toHaveBeenCalled();
  });

  it('promedia los 7 días anteriores, sin contar hoy', async () => {
    const { steps, evaluate, get } = setup();
    steps.set(ANA, {
      '2026-11-07': 50_000, // hace 8 días
      '2026-11-08': 6000,
      '2026-11-14': 8000,
      '2026-11-15': 10, // hoy
    });
    const response = await get();
    expect(evaluate).toHaveBeenCalledWith({
      avgDailySteps: 7000,
      currentBiomarkers: [],
      history: [],
    });
    expect(response.body).toMatchObject({ lastUpdated: null, zones: [{ zone: 'MUSCLE' }] });
  });

  it('devuelve 401 sin token', async () => {
    expect((await request(setup().app).get('/api/twin/summary')).status).toBe(401);
  });

  it('devuelve 503 si la IA falla, sin usar un resultado de otros datos ni guardar el error', async () => {
    const { readings, evaluate, redis, get } = setup();
    readings.set(ANA, [reading('GLUCOSE', 90)]);
    await get();
    const saved = redis.values.get(KEY);
    readings.set(ANA, [reading('GLUCOSE', 140)]);
    evaluate.mockRejectedValueOnce(twinUnavailable());
    const response = await get();
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ code: 'TWIN_UNAVAILABLE', message: expect.any(String) });
    expect(redis.values.get(KEY)).toBe(saved);
  });

  describe('caché', () => {
    it('la segunda consulta no llama a la IA y vence en 24 horas', async () => {
      const { readings, evaluate, redis, get } = setup();
      readings.set(ANA, [reading('GLUCOSE', 114)]);
      const first = await get();
      const second = await get();
      expect(second.body).toEqual(first.body);
      expect(evaluate).toHaveBeenCalledTimes(1);
      expect([...redis.values.keys()]).toEqual([KEY]);
      expect(redis.set.mock.calls[0]![2]).toEqual({ expiration: { type: 'EX', value: 86_400 } });
    });

    it('un examen nuevo, uno eliminado o pasos nuevos vuelven a evaluar', async () => {
      const { readings, steps, evaluate, get } = setup();
      const old = reading('GLUCOSE', 90, '2026-10-01T15:00:00Z');
      readings.set(ANA, [old]);
      await get();
      readings.set(ANA, [reading('GLUCOSE', 114), old]);
      await get();
      readings.set(ANA, [old]);
      await get();
      steps.set(ANA, { '2026-11-14': 8000 });
      await get();
      expect(
        evaluate.mock.calls.map(([input]) => [
          input.currentBiomarkers[0]!.value,
          input.avgDailySteps,
        ])
      ).toEqual([
        [90, 0],
        [114, 0],
        [90, 0],
        [90, 8000],
      ]);
    });

    it('distingue 0 pasos registrados de no tener registros, aunque la IA reciba lo mismo', async () => {
      const { readings, steps, evaluate, get } = setup();
      readings.set(ANA, [reading('GLUCOSE', 90)]);
      expect((await get()).body.zones).toHaveLength(1);
      steps.set(ANA, { '2026-11-14': 0 });
      expect((await get()).body.zones).toHaveLength(2);
      expect(evaluate).toHaveBeenCalledTimes(1);
    });

    it.each(['{', '{}', JSON.stringify({ fingerprint: 'x', zones: [] })])(
      'ignora un valor dañado: %s',
      async (value) => {
        const { readings, evaluate, redis, get } = setup();
        readings.set(ANA, [reading('GLUCOSE', 90)]);
        redis.values.set(KEY, value);
        expect((await get()).status).toBe(200);
        expect(evaluate).toHaveBeenCalledTimes(1);
      }
    );

    it('ignora zonas dañadas aunque la huella coincida', async () => {
      const { readings, evaluate, redis, get } = setup();
      readings.set(ANA, [reading('GLUCOSE', 90)]);
      await get();
      const saved = JSON.parse(redis.values.get(KEY)!);
      redis.values.set(KEY, JSON.stringify({ ...saved, zones: saved.zones.slice(1) }));
      expect((await get()).body.zones).toHaveLength(1);
      expect(evaluate).toHaveBeenCalledTimes(2);
    });

    it.each([
      ['falla', () => Promise.reject(new Error('sin conexión'))],
      ['no responde', () => new Promise<never>(() => undefined)],
    ])('si Redis %s, el endpoint sigue funcionando', async (_name, behavior) => {
      const { readings, redis, cache, get } = setup();
      readings.set(ANA, [reading('GLUCOSE', 90)]);
      redis.get.mockImplementation(behavior);
      redis.set.mockImplementation(behavior);
      redis.del.mockImplementation(behavior);
      expect((await get()).status).toBe(200);
      await expect(cache.delete(ANA)).resolves.toBeUndefined();
      expect(logSpy).toHaveBeenCalledTimes(1);
    });

    it('borra solo la clave del paciente', async () => {
      const { readings, redis, cache, get } = setup();
      for (const id of [ANA, LUIS]) {
        readings.set(id, [reading('GLUCOSE', 90)]);
        await get(id);
      }
      await cache.delete(ANA);
      expect([...redis.values.keys()]).toEqual([`twin:summary:${LUIS}`]);
    });
  });

  it.each([
    ['durante la evaluación', [false]],
    ['justo mientras se guardaba el resultado', [true, false]],
  ])('si la cuenta se elimina %s, no deja nada en la caché', async (_name, answers) => {
    const { readings, redis, exists, get } = setup();
    readings.set(ANA, [reading('GLUCOSE', 90)]);
    answers.forEach((answer) => exists.mockResolvedValueOnce(answer));
    const response = await get();
    expect(response.status).toBe(401);
    expect(response.body.code).toBe('UNAUTHENTICATED');
    expect(redis.values.size).toBe(0);
    expect(redis.set).toHaveBeenCalledTimes(answers.length - 1);
  });

  it('ningún paciente recibe el resultado de otro, tampoco desde la caché', async () => {
    const { readings, evaluate, get } = setup();
    evaluate.mockImplementation(async ({ currentBiomarkers: [glucose] }) =>
      allZones({ METABOLISM: { summary: `valor ${glucose!.value}` } })
    );
    readings.set(ANA, [reading('GLUCOSE', 90)]);
    readings.set(LUIS, [reading('GLUCOSE', 140)]);
    for (const [id, value] of [[ANA, 90], [LUIS, 140], [ANA, 90], [LUIS, 140]] as const) {
      expect((await get(id)).body.zones[0].summary).toBe(`valor ${value}`);
    }
    expect(evaluate).toHaveBeenCalledTimes(2);
  });
});
