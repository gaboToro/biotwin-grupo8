import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApiRouter } from '../../src/apiRouter';
import { DeleteAccountUseCase } from '../../src/modules/identity-profile/application/DeleteAccountUseCase';
import { GetProfileUseCase } from '../../src/modules/identity-profile/application/GetProfileUseCase';
import { LoginUseCase } from '../../src/modules/identity-profile/application/LoginUseCase';
import { RegisterPatientUseCase } from '../../src/modules/identity-profile/application/RegisterPatientUseCase';
import { UpdateProfileUseCase } from '../../src/modules/identity-profile/application/UpdateProfileUseCase';
import { BodyMetrics } from '../../src/modules/identity-profile/domain/BodyMetrics';
import { createAuthRouter } from '../../src/modules/identity-profile/infrastructure/authRouter';
import { createProfileRouter } from '../../src/modules/identity-profile/infrastructure/profileRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { createRequireAuth } from '../../src/shared/auth/requireAuth';
import { buildTestApp } from '../testApp';
import {
  FakePasswordHasher,
  InMemoryBodyMetricsRepository,
  InMemoryPatientRepository,
  registration,
} from './fakes';

const OTHER = { ...registration, fullName: 'Luis Vera', nationalId: '0912345678', email: 'luis@salud.ec' };
const errorBody = (code: string) => ({ code, message: expect.any(String) });

async function setup() {
  const tokenIssuer = new JwtService({
    secret: 'clave-de-prueba-con-mas-de-32-caracteres',
    expiresIn: '7d',
  });
  const patients = new InMemoryPatientRepository();
  const bodyMetrics = new InMemoryBodyMetricsRepository();
  const clearCaches = jest.fn<Promise<void>, [string]>(async () => undefined);
  const deps = { patients, bodyMetrics, passwordHasher: new FakePasswordHasher(), tokenIssuer };
  const app = buildTestApp({
    apiRouter: createApiRouter({
      authRouter: createAuthRouter({
        registerPatient: new RegisterPatientUseCase({
          ...deps,
          now: () => new Date(),
          generateId: randomUUID,
        }),
        login: new LoginUseCase(deps),
      }),
      requireAuth: createRequireAuth(tokenIssuer, (id) => patients.exists(id)),
      protectedRouters: {
        '/profile': createProfileRouter({
          getProfile: new GetProfileUseCase(deps),
          updateProfile: new UpdateProfileUseCase(deps),
          deleteAccount: new DeleteAccountUseCase({ patients, caches: { clear: clearCaches } }),
        }),
      },
    }),
  });
  const signUp = async (data: object) => {
    const { body } = await request(app).post('/api/auth/register').send(data);
    return { id: body.user.id as string, auth: `Bearer ${body.token}` };
  };
  const maria = await signUp(registration);
  const luis = await signUp(OTHER);
  return {
    patients,
    bodyMetrics,
    clearCaches,
    maria,
    luis,
    get: (auth: string) => request(app).get('/api/profile/me').set('Authorization', auth),
    patch: (auth: string, body: object) =>
      request(app).patch('/api/profile/me').set('Authorization', auth).send(body),
    remove: (auth: string, body: object = {}) =>
      request(app).delete('/api/profile/me').set('Authorization', auth).send(body),
    login: (password: string) =>
      request(app).post('/api/auth/login').send({ identifier: registration.email, password }),
    app,
  };
}

describe('GET /api/profile/me', () => {
  it('devuelve metrics null si no hay medidas', async () => {
    const { get, maria } = await setup();
    const response = await get(maria.auth);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: { fullName: 'María Castro', email: 'maria.castro@salud.ec', planTier: 'FREE' },
      metrics: null,
      sensorsEnabled: true,
    });
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('devuelve la última medida con la diferencia de peso', async () => {
    const { get, maria, luis, bodyMetrics } = await setup();
    const base = { bodyFatPct: 27.4, muscleMassPct: 33.8, bmi: 26.8 };
    bodyMetrics.byPatient.set(maria.id, [
      BodyMetrics.create({ ...base, measuredOn: '2026-11-14', weightKg: 82.4 }),
      BodyMetrics.create({ ...base, measuredOn: '2026-10-14', weightKg: 83.6 }),
    ]);
    expect((await get(maria.auth)).body.metrics).toEqual({
      measuredAt: '2026-11-14',
      weightKg: 82.4,
      weightDeltaKg: -1.2,
      bodyFatPct: 27.4,
      muscleMassPct: 33.8,
      bmi: 26.8,
    });
    expect((await get(luis.auth)).body.metrics).toBeNull();
  });

  it('devuelve 401 sin token o si la cuenta ya no existe', async () => {
    const { app, get, patch, maria, patients } = await setup();
    patients.accounts.length = 0;
    for (const response of [
      await request(app).get('/api/profile/me'),
      await request(app).patch('/api/profile/me').send({ fullName: 'Ana Castro' }),
      await get(maria.auth),
      await patch(maria.auth, { fullName: 'Ana Castro' }),
    ]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual(errorBody('UNAUTHENTICATED'));
    }
  });
});

describe('PATCH /api/profile/me', () => {
  it('actualiza nombre y correo con la respuesta exacta', async () => {
    const { patch, get, maria } = await setup();
    const response = await patch(maria.auth, { fullName: ' Ana Castro ', email: 'ANA@salud.ec' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      updated: true,
      user: { fullName: 'Ana Castro', email: 'ana@salud.ec' },
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect((await get(maria.auth)).body.user.email).toBe('ana@salud.ec');
  });

  it('permite cambiar un solo campo', async () => {
    const { patch, maria } = await setup();
    const response = await patch(maria.auth, { fullName: 'Ana Castro' });
    expect(response.body.user).toEqual({ fullName: 'Ana Castro', email: registration.email });
  });

  it('acepta el propio correo, también con otras mayúsculas', async () => {
    const { patch, maria } = await setup();
    const email = registration.email.toUpperCase();
    const response = await patch(maria.auth, { fullName: registration.fullName, email });
    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(registration.email);
  });

  it('devuelve 409 con el correo de otra cuenta y no guarda nada', async () => {
    const { patch, get, maria } = await setup();
    const response = await patch(maria.auth, { fullName: 'Ana Castro', email: OTHER.email });
    expect(response.status).toBe(409);
    expect(response.body).toEqual(errorBody('EMAIL_NOT_AVAILABLE'));
    expect((await get(maria.auth)).body.user.fullName).toBe(registration.fullName);
  });

  it('cambia la contraseña con la actual correcta', async () => {
    const { patch, login, maria } = await setup();
    const response = await patch(maria.auth, {
      currentPassword: registration.password,
      newPassword: 'NuevaClave456!',
    });
    expect(response.status).toBe(200);
    expect((await login('NuevaClave456!')).status).toBe(200);
    expect((await login(registration.password)).status).toBe(401);
  });

  it('con la contraseña actual incorrecta devuelve 400 y no guarda nada', async () => {
    const { patch, get, login, maria } = await setup();
    const response = await patch(maria.auth, {
      fullName: 'Ana Castro',
      currentPassword: 'incorrecta',
      newPassword: 'NuevaClave456!',
    });
    expect(response.status).toBe(400);
    expect(response.body).toEqual(errorBody('INVALID_CURRENT_PASSWORD'));
    expect((await get(maria.auth)).body.user.fullName).toBe(registration.fullName);
    expect((await login(registration.password)).status).toBe(200);
  });

  it.each([
    ['cuerpo vacío', {}],
    ['solo campos no editables', { planTier: 'PLUS', nationalId: '0000000000', id: 'x' }],
    ['solo la contraseña actual', { currentPassword: registration.password }],
    ['solo la contraseña nueva', { newPassword: 'NuevaClave456!' }],
    ['contraseña nueva corta', { currentPassword: registration.password, newPassword: '1234567' }],
    ['nombre corto', { fullName: 'ab' }],
    ['correo inválido', { email: 'maria' }],
    ['nombre nulo', { fullName: null }],
    ['nombre válido con correo inválido', { fullName: 'Ana Castro', email: 'maria' }],
  ])('devuelve 400 con %s sin guardar nada', async (_name, body) => {
    const { patch, patients, maria } = await setup();
    const before = await patients.findById(maria.id);
    const response = await patch(maria.auth, body);
    expect(response.status).toBe(400);
    expect(response.body).toEqual(errorBody('VALIDATION_ERROR'));
    expect(await patients.findById(maria.id)).toBe(before);
  });

  it('ignora la identidad y el plan del cuerpo: solo cambia al dueño del token', async () => {
    const { patch, get, patients, maria, luis } = await setup();
    await patch(maria.auth, {
      fullName: 'Ana Castro',
      id: luis.id,
      userId: luis.id,
      planTier: 'PLUS',
      nationalId: '0000000000',
    });
    expect(await patients.findById(maria.id)).toMatchObject({
      fullName: { value: 'Ana Castro' },
      planTier: 'FREE',
      nationalId: { value: registration.nationalId },
    });
    expect((await get(luis.auth)).body.user).toEqual({
      fullName: 'Luis Vera',
      email: 'luis@salud.ec',
      planTier: 'FREE',
    });
  });
});

describe('DELETE /api/profile/me', () => {
  it('elimina solo la cuenta del token, aunque el cuerpo indique otra', async () => {
    const { remove, get, patients, clearCaches, maria, luis } = await setup();
    const response = await remove(maria.auth, { id: luis.id, patientId: luis.id });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ deleted: true });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(patients.accounts.map(({ id }) => id)).toEqual([luis.id]);
    expect(clearCaches.mock.calls).toEqual([[maria.id]]);
    expect((await get(maria.auth)).status).toBe(401);
    expect((await get(luis.auth)).status).toBe(200);
  });

  it('exige sesión', async () => {
    const { app, patients } = await setup();
    expect((await request(app).delete('/api/profile/me')).status).toBe(401);
    expect(patients.accounts).toHaveLength(2);
  });

  it('una segunda solicitud devuelve 401', async () => {
    const { remove, maria } = await setup();
    await remove(maria.auth);
    const response = await remove(maria.auth);
    expect(response.status).toBe(401);
    expect(response.body).toEqual(errorBody('UNAUTHENTICATED'));
  });

  it('si otra solicitud ya la eliminó tras validar el token, devuelve 401', async () => {
    const { remove, patients, clearCaches, maria } = await setup();
    patients.delete = async () => false;
    expect((await remove(maria.auth)).status).toBe(401);
    expect(clearCaches).not.toHaveBeenCalled();
  });

  it('si falla la base devuelve el error y no toca la caché', async () => {
    const logSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { remove, patients, clearCaches, maria } = await setup();
    patients.delete = () => Promise.reject(new Error(`falló ${registration.email}`));
    const response = await remove(maria.auth);
    const logs = JSON.stringify(logSpy.mock.calls);
    logSpy.mockRestore();
    expect(response.status).toBe(500);
    expect(clearCaches).not.toHaveBeenCalled();
    expect(logs).not.toContain(registration.email);
  });
});
