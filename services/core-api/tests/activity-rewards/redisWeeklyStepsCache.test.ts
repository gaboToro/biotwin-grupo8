import { RedisWeeklyStepsCache } from '../../src/modules/activity-rewards/infrastructure/RedisWeeklyStepsCache';

const WEEK = '2026-12-28';
const STEPS = { '2026-12-28': 8000, '2026-12-30': 7420 };

class FakeRedis {
  readonly values = new Map<string, string>();
  readonly get = jest.fn(async (key: string) => this.values.get(key) ?? null);
  readonly set = jest.fn(async (key: string, value: string, _options: object) => {
    this.values.set(key, value);
    return 'OK';
  });
  readonly del = jest.fn(async (key: string) => Number(this.values.delete(key)));
}

describe('RedisWeeklyStepsCache', () => {
  let redis: FakeRedis;
  let cache: RedisWeeklyStepsCache;
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    redis = new FakeRedis();
    cache = new RedisWeeklyStepsCache(redis, { timeoutMs: 50 });
    logSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => logSpy.mockRestore());

  it('guarda una sola clave por paciente, con la semana dentro y vencimiento', async () => {
    await cache.set('p1', WEEK, STEPS);
    expect(redis.set.mock.calls).toEqual([
      [
        'activity:week:p1',
        JSON.stringify({ weekStart: WEEK, steps: STEPS }),
        { expiration: { type: 'EX', value: 300 } },
      ],
    ]);
    await expect(cache.get('p1', WEEK)).resolves.toEqual(STEPS);
  });

  it('no devuelve la semana anterior ni los datos de otro paciente', async () => {
    await cache.set('p1', WEEK, STEPS);
    await expect(cache.get('p1', '2027-01-04')).resolves.toBeUndefined();
    await expect(cache.get('p2', WEEK)).resolves.toBeUndefined();
  });

  it.each([
    'no es json',
    'null',
    '[]',
    '{"weekStart":"2026-12-28"}',
    '{"weekStart":"2026-12-28","steps":{"2026-12-28":"8000"}}',
    '{"weekStart":"2026-12-28","steps":{"2026-12-28":-1}}',
  ])('ignora el valor dañado %s', async (value) => {
    redis.values.set('activity:week:p1', value);
    await expect(cache.get('p1', WEEK)).resolves.toBeUndefined();
  });

  it('borra solo la semana del paciente y olvida que estaba desactualizada', async () => {
    await cache.set('p1', WEEK, STEPS);
    await cache.set('p2', WEEK, STEPS);
    redis.set.mockRejectedValueOnce(new Error('sin conexión'));
    await cache.set('p1', WEEK, STEPS);
    await cache.delete('p1');
    expect([...redis.values.keys()]).toEqual(['activity:week:p2']);
    redis.get.mockClear();
    await cache.get('p1', WEEK);
    expect(redis.get).toHaveBeenCalledTimes(1);
  });

  it('con Redis caído, borrar no falla', async () => {
    redis.del.mockRejectedValueOnce(new Error('sin conexión'));
    await expect(cache.delete('p1')).resolves.toBeUndefined();
  });

  it('con Redis caído no falla y avisa una vez por caída', async () => {
    const down = () => Promise.reject(new Error('sin conexión'));
    redis.get.mockImplementation(down);
    redis.set.mockImplementation(down);
    await expect(cache.get('p1', WEEK)).resolves.toBeUndefined();
    await expect(cache.set('p1', WEEK, STEPS)).resolves.toBeUndefined();
    await cache.get('p1', WEEK);
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('p1');

    redis.get.mockResolvedValue(null);
    await cache.get('p2', WEEK);
    redis.get.mockImplementation(down);
    await cache.get('p2', WEEK);
    expect(logSpy).toHaveBeenCalledTimes(2);
  });

  it('no devuelve un valor antiguo si no pudo actualizarlo durante una caída', async () => {
    await cache.set('p1', WEEK, STEPS);
    await cache.set('p2', WEEK, STEPS);
    redis.set.mockRejectedValueOnce(new Error('sin conexión'));
    await cache.set('p1', WEEK, { '2026-12-30': 8100 });

    await expect(cache.get('p1', WEEK)).resolves.toBeUndefined();
    await expect(cache.get('p2', WEEK)).resolves.toEqual(STEPS);
    await cache.set('p1', WEEK, { '2026-12-30': 8100 });
    await expect(cache.get('p1', WEEK)).resolves.toEqual({ '2026-12-30': 8100 });
  });

  it('no espera a un Redis que no responde', async () => {
    redis.get.mockReturnValue(new Promise(() => undefined));
    redis.set.mockReturnValue(new Promise(() => undefined));
    const startedAt = Date.now();
    await expect(cache.get('p1', WEEK)).resolves.toBeUndefined();
    await expect(cache.set('p1', WEEK, STEPS)).resolves.toBeUndefined();
    expect(Date.now() - startedAt).toBeLessThan(1_000);
  });
});
