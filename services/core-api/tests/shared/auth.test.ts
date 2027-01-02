import { Router } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApiRouter } from '../../src/apiRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { createRequireAuth, getUserId } from '../../src/shared/auth/requireAuth';
import { buildTestApp } from '../testApp';

const SECRET = 'clave-de-prueba-con-mas-de-32-caracteres';
const USER_ID = '3f0c1a52-6f0e-4a53-9d53-0d9a0f3c8b11';
const tokens = new JwtService({ secret: SECRET, expiresIn: '7d' });

describe('JwtService', () => {
  it('solo incluye sub, iat y exp, con la duración configurada', () => {
    const { header, payload } = jwt.decode(tokens.issue(USER_ID), { complete: true })!;
    const claims = payload as jwt.JwtPayload;
    expect(header.alg).toBe('HS256');
    expect(Object.keys(claims).sort()).toEqual(['exp', 'iat', 'sub']);
    expect(claims.sub).toBe(USER_ID);
    expect(claims.exp! - claims.iat!).toBe(7 * 24 * 60 * 60);
  });
});

describe('Middleware de autenticación', () => {
  const me = Router().get('/', (req, res) => {
    res.json({ userId: getUserId(req) });
  });
  const accountExists = jest.fn<Promise<boolean>, [string]>(async () => true);
  beforeEach(() => accountExists.mockClear());
  const app = buildTestApp({
    apiRouter: createApiRouter({
      authRouter: Router().post('/login', (_req, res) => {
        res.json({ public: true });
      }),
      requireAuth: createRequireAuth(tokens, accountExists),
      protectedRouters: { '/me': me },
    }),
  });

  it('entrega el userId del token e ignora el que envía el cliente', async () => {
    const response = await request(app)
      .get('/api/me?userId=otro')
      .set('Authorization', `Bearer ${tokens.issue(USER_ID)}`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ userId: USER_ID });
    expect(accountExists.mock.calls).toEqual([[USER_ID]]);
  });

  const valid = tokens.issue(USER_ID);
  const [header, , signature] = valid.split('.');
  const forged = Buffer.from(JSON.stringify({ sub: 'otro', exp: 9_999_999_999 })).toString('base64url');
  const sign = (payload: object, options: jwt.SignOptions = {}, secret = SECRET) =>
    `Bearer ${jwt.sign(payload, secret, options)}`;

  it.each([
    ['ausente', undefined],
    ['sin esquema Bearer', valid],
    ['con otro esquema', `Basic ${valid}`],
    ['vacío', 'Bearer '],
    ['con formato inválido', 'Bearer abc'],
    ['alterado', `Bearer ${header}.${forged}.${signature}`],
    ['vencido', sign({ sub: USER_ID }, { expiresIn: -1 })],
    ['firmado con otra clave', sign({ sub: USER_ID }, { expiresIn: '1h' }, 'x'.repeat(32))],
    ['con otro algoritmo', sign({ sub: USER_ID }, { expiresIn: '1h', algorithm: 'HS512' })],
    ['sin firma', `Bearer ${jwt.sign({ sub: USER_ID }, '', { algorithm: 'none' })}`],
    ['sin vencimiento', sign({ sub: USER_ID })],
    ['sin id de paciente', sign({}, { expiresIn: '1h' })],
  ])('rechaza un token %s', async (_name, authorization) => {
    const call = request(app).get('/api/me');
    const response = await (authorization ? call.set('Authorization', authorization) : call);
    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'UNAUTHENTICATED', message: expect.any(String) });
    // Se descarta sin consultar la base
    expect(accountExists).not.toHaveBeenCalled();
  });

  it('rechaza un token válido de una cuenta que ya no existe', async () => {
    accountExists.mockResolvedValueOnce(false);
    const response = await request(app).get('/api/me').set('Authorization', `Bearer ${valid}`);
    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'UNAUTHENTICATED', message: expect.any(String) });
  });

  it('si falla la base responde 500 y no 401, que cerraría la sesión', async () => {
    const logSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    accountExists.mockRejectedValueOnce(new Error('sin conexión'));
    const response = await request(app).get('/api/me').set('Authorization', `Bearer ${valid}`);
    logSpy.mockRestore();
    expect(response.status).toBe(500);
    expect(response.body.code).toBe('INTERNAL_ERROR');
  });

  it('deja /auth público y conserva el 404 en rutas inexistentes', async () => {
    expect((await request(app).post('/api/auth/login')).status).toBe(200);
    expect((await request(app).get('/api/nada')).status).toBe(404);
  });
});
