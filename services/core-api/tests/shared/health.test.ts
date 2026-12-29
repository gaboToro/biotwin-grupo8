import request from 'supertest';
import { buildTestApp } from '../testApp';

const up = async () => undefined;
const down = async () => {
  throw new Error('connect ECONNREFUSED 10.0.0.5:5432');
};

describe('GET /health', () => {
  it('devuelve 200 si PostgreSQL y Redis responden', async () => {
    const response = await request(buildTestApp()).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      dependencies: { postgres: 'up', redis: 'up' },
    });
  });

  it.each([
    ['PostgreSQL', { postgres: down, redis: up }, { postgres: 'down', redis: 'up' }],
    ['Redis', { postgres: up, redis: down }, { postgres: 'up', redis: 'down' }],
  ])('devuelve 503 sin detalles internos si falla %s', async (_name, healthChecks, dependencies) => {
    const response = await request(buildTestApp({ healthChecks })).get('/health');
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'degraded', dependencies });
  });

  it('devuelve 503 si una dependencia no responde a tiempo', async () => {
    const healthChecks = { postgres: up, redis: () => new Promise<void>(() => undefined) };
    const app = buildTestApp({ healthChecks, healthTimeoutMs: 20 });
    const response = await request(app).get('/health');
    expect(response.status).toBe(503);
    expect(response.body.dependencies).toEqual({ postgres: 'up', redis: 'down' });
  });

  it('no está sujeto al rate limiting', async () => {
    const app = buildTestApp({ rateLimit: { windowMs: 60_000, maxRequests: 1 } });
    for (let i = 0; i < 3; i += 1) {
      expect((await request(app).get('/health')).status).toBe(200);
    }
  });
});
