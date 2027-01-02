import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApiRouter } from '../../src/apiRouter';
import { LoginUseCase } from '../../src/modules/identity-profile/application/LoginUseCase';
import { RegisterPatientUseCase } from '../../src/modules/identity-profile/application/RegisterPatientUseCase';
import { createAuthRouter } from '../../src/modules/identity-profile/infrastructure/authRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { createRequireAuth } from '../../src/shared/auth/requireAuth';
import { buildTestApp } from '../testApp';
import { FakePasswordHasher, InMemoryPatientRepository, registration } from './fakes';

function setup() {
  const tokenIssuer = new JwtService({
    secret: 'clave-de-prueba-con-mas-de-32-caracteres',
    expiresIn: '7d',
  });
  const deps = {
    patients: new InMemoryPatientRepository(),
    passwordHasher: new FakePasswordHasher(),
    tokenIssuer,
  };
  const registerPatient = new RegisterPatientUseCase({
    ...deps,
    now: () => new Date(),
    generateId: randomUUID,
  });
  const apiRouter = createApiRouter({
    authRouter: createAuthRouter({ registerPatient, login: new LoginUseCase(deps) }),
    requireAuth: createRequireAuth(tokenIssuer, async () => true),
    protectedRouters: {},
  });
  return buildTestApp({ apiRouter });
}

const errorBody = (code: string) => ({ code, message: expect.any(String) });

describe('POST /api/auth/register', () => {
  it('devuelve 201 con el contrato exacto, sin cédula ni hash', async () => {
    const response = await request(setup()).post('/api/auth/register').send(registration);
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      token: expect.any(String),
      user: {
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        fullName: 'María Castro',
        email: 'maria.castro@salud.ec',
        planTier: 'FREE',
      },
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect((jwt.decode(response.body.token) as jwt.JwtPayload).sub).toBe(response.body.user.id);
  });

  it.each([
    ['LOPDP en false', { lopdpAccepted: false }],
    ['LOPDP como texto', { lopdpAccepted: 'true' }],
    ['LOPDP ausente', { lopdpAccepted: undefined }],
    ['cédula numérica', { nationalId: 1724589103 }],
    ['cédula corta', { nationalId: '172458910' }],
    ['correo como objeto', { email: { a: 1 } }],
    ['contraseña corta', { password: '1234567' }],
  ])('devuelve 400 con %s', async (_name, override) => {
    const response = await request(setup())
      .post('/api/auth/register')
      .send({ ...registration, ...override });
    expect(response.status).toBe(400);
    expect(response.body).toEqual(errorBody('VALIDATION_ERROR'));
  });

  it('devuelve 400 sin cuerpo', async () => {
    const response = await request(setup()).post('/api/auth/register');
    expect(response.status).toBe(400);
  });

  it('devuelve 409 si la cuenta ya existe', async () => {
    const app = setup();
    await request(app).post('/api/auth/register').send(registration);
    const response = await request(app).post('/api/auth/register').send(registration);
    expect(response.status).toBe(409);
    expect(response.body).toEqual(errorBody('ACCOUNT_ALREADY_EXISTS'));
  });
});

describe('POST /api/auth/login', () => {
  it('devuelve 200 con el mismo usuario', async () => {
    const app = setup();
    const registered = await request(app).post('/api/auth/register').send(registration);
    const response = await request(app)
      .post('/api/auth/login')
      .send({ identifier: '1724589103', password: registration.password });
    expect(response.status).toBe(200);
    expect(response.body.user).toEqual(registered.body.user);
  });

  it('devuelve 401 idéntico con cuenta inexistente y contraseña incorrecta', async () => {
    const app = setup();
    await request(app).post('/api/auth/register').send(registration);
    const attempt = (identifier: string) =>
      request(app).post('/api/auth/login').send({ identifier, password: 'mala' });
    const [wrong, unknown] = await Promise.all([attempt(registration.email), attempt('no@salud.ec')]);
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual(errorBody('INVALID_CREDENTIALS'));
    expect([unknown.status, unknown.body]).toEqual([wrong.status, wrong.body]);
  });

  it.each([{}, { identifier: 'maria', password: 'x' }, { identifier: 'a@b.ec', password: '' }])(
    'devuelve 400 con %j',
    async (body) => {
      const response = await request(setup()).post('/api/auth/login').send(body);
      expect(response.status).toBe(400);
      expect(response.body).toEqual(errorBody('VALIDATION_ERROR'));
    }
  );
});
