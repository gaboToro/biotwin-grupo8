import { Router } from 'express';
import request from 'supertest';
import { AppError } from '../../src/shared/errors/AppError';
import { buildTestApp } from '../testApp';

function buildApiRouter(): Router {
  const router = Router();
  router.post('/echo', (req, res) => {
    res.json(req.body);
  });
  router.get('/conflict', () => {
    throw new AppError('CONFLICT', 'EMAIL_TAKEN', 'El correo ya está registrado.');
  });
  router.get('/crash', async () => {
    throw new Error('fallo con paciente@correo.com');
  });
  router.get('/partial', (_req, res) => {
    res.write('parcial');
    throw new Error('fallo a mitad de respuesta');
  });
  return router;
}

describe('Manejo de errores', () => {
  const app = buildTestApp({ apiRouter: buildApiRouter() });
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    logSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => logSpy.mockRestore());

  it.each(['/no-existe', '/api/no-existe'])('devuelve 404 en %s', async (path) => {
    const response = await request(app).get(path);
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'NOT_FOUND', message: expect.any(String) });
  });

  it('devuelve 400 si el JSON es inválido', async () => {
    const response = await request(app)
      .post('/api/echo')
      .set('Content-Type', 'application/json')
      .send('{"clave": ');
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'INVALID_JSON', message: expect.any(String) });
  });

  it('devuelve 400 si la URL está mal codificada', async () => {
    const router = Router();
    router.get('/items/:id', (_req, res) => {
      res.json({});
    });
    const response = await request(buildTestApp({ apiRouter: router })).get('/api/items/%E0%A4%A');
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'BAD_REQUEST', message: expect.any(String) });
  });

  it('devuelve 413 si el JSON supera el límite', async () => {
    const response = await request(app)
      .post('/api/echo')
      .send({ data: 'x'.repeat(101 * 1024) });
    expect(response.status).toBe(413);
    expect(response.body).toEqual({ code: 'PAYLOAD_TOO_LARGE', message: expect.any(String) });
  });

  it('traduce un AppError a su estado HTTP', async () => {
    const response = await request(app).get('/api/conflict');
    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      code: 'EMAIL_TAKEN',
      message: 'El correo ya está registrado.',
    });
    expect(logSpy).not.toHaveBeenCalled();
  });

  it('oculta el error interno en la respuesta y en los logs', async () => {
    const response = await request(app).get('/api/crash');
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: expect.any(String) });
    expect(response.text).not.toContain('paciente@correo.com');
    expect(logSpy).toHaveBeenCalled();
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('paciente@correo.com');
  });

  it('corta la conexión si la respuesta ya había empezado', async () => {
    await expect(request(app).get('/api/partial')).rejects.toThrow();
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('fallo a mitad');
  });

  it('incluye cabeceras de seguridad y oculta Express', async () => {
    const response = await request(app).get('/api/no-existe');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});
