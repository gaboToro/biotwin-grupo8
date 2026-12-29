import request from 'supertest';
import { buildTestApp } from '../testApp';

describe('Rate limiting en /api', () => {
  it('rechaza la solicitud 61 dentro de un minuto', async () => {
    const app = buildTestApp();
    for (let i = 1; i <= 60; i += 1) {
      expect((await request(app).get('/api/ruta')).status).toBe(404);
    }

    const response = await request(app).get('/api/ruta');
    expect(response.status).toBe(429);
    expect(response.body).toEqual({ code: 'TOO_MANY_REQUESTS', message: expect.any(String) });
    expect(response.headers['retry-after']).toBeDefined();
  });

  it('vuelve a aceptar solicitudes al terminar la ventana', async () => {
    const app = buildTestApp({ rateLimit: { windowMs: 200, maxRequests: 1 } });
    await request(app).get('/api/ruta');
    expect((await request(app).get('/api/ruta')).status).toBe(429);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect((await request(app).get('/api/ruta')).status).toBe(404);
  });
});
