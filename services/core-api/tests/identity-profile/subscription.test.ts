import { Router } from 'express';
import request from 'supertest';
import { createApiRouter } from '../../src/apiRouter';
import { CancelSubscriptionUseCase } from '../../src/modules/identity-profile/application/CancelSubscriptionUseCase';
import { DeleteAccountUseCase } from '../../src/modules/identity-profile/application/DeleteAccountUseCase';
import { GetProfileUseCase } from '../../src/modules/identity-profile/application/GetProfileUseCase';
import { UpdateProfileUseCase } from '../../src/modules/identity-profile/application/UpdateProfileUseCase';
import { UpgradeSubscriptionUseCase } from '../../src/modules/identity-profile/application/UpgradeSubscriptionUseCase';
import { ConsentRecord } from '../../src/modules/identity-profile/domain/ConsentRecord';
import { Email } from '../../src/modules/identity-profile/domain/Email';
import { FullName } from '../../src/modules/identity-profile/domain/FullName';
import { NationalId } from '../../src/modules/identity-profile/domain/NationalId';
import { PatientAccount } from '../../src/modules/identity-profile/domain/PatientAccount';
import { createProfileRouter } from '../../src/modules/identity-profile/infrastructure/profileRouter';
import { createSubscriptionRouter } from '../../src/modules/identity-profile/infrastructure/subscriptionRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { createRequireAuth } from '../../src/shared/auth/requireAuth';
import { buildTestApp } from '../testApp';
import {
  FakePasswordHasher,
  InMemoryBodyMetricsRepository,
  InMemoryPatientRepository,
} from './fakes';

const MARIA = '3f0c1a52-6f0e-4a53-9d53-0d9a0f3c8b11';
const LUIS = '8b1d7c0e-2f43-4c1b-a0a5-6f2f1f0c9d22';

const buildAccount = (id = MARIA, nationalId = '1724589103', email = 'maria@salud.ec') =>
  PatientAccount.register({
    id,
    fullName: FullName.create('María Castro'),
    nationalId: NationalId.create(nationalId),
    email: Email.create(email),
    passwordHash: 'hash',
    consent: ConsentRecord.restore('v1', new Date('2026-11-14T10:30:00Z')),
  });

describe('PatientAccount', () => {
  it('cambia de plan sin modificar la cuenta original ni los demás datos', () => {
    const free = buildAccount();
    const plus = free.upgradeToPlus();
    expect(plus).toEqual({ ...free, planTier: 'PLUS' });
    expect(free.planTier).toBe('FREE');
    expect(plus.upgradeToPlus()).toEqual(plus);
    expect(plus.downgradeToFree()).toEqual(free);
    expect(free.downgradeToFree()).toEqual(free);
  });
});

async function setup() {
  const tokens = new JwtService({
    secret: 'clave-de-prueba-con-mas-de-32-caracteres',
    expiresIn: '7d',
  });
  const patients = new InMemoryPatientRepository();
  await patients.add(buildAccount());
  await patients.add(buildAccount(LUIS, '0912345678', 'luis@salud.ec'));
  const deps = {
    patients,
    bodyMetrics: new InMemoryBodyMetricsRepository(),
    passwordHasher: new FakePasswordHasher(),
  };
  const app = buildTestApp({
    apiRouter: createApiRouter({
      authRouter: Router(),
      requireAuth: createRequireAuth(tokens, async () => true),
      protectedRouters: {
        '/profile': createProfileRouter({
          getProfile: new GetProfileUseCase(deps),
          updateProfile: new UpdateProfileUseCase(deps),
          deleteAccount: new DeleteAccountUseCase({
            patients,
            caches: { clear: async () => undefined },
          }),
        }),
        '/subscription': createSubscriptionRouter({
          upgradeSubscription: new UpgradeSubscriptionUseCase(patients),
          cancelSubscription: new CancelSubscriptionUseCase(patients),
        }),
      },
    }),
  });
  const as = (id: string) => {
    const authorization = `Bearer ${tokens.issue(id)}`;
    const post = (path: string, body?: object) =>
      request(app).post(`/api/subscription${path}`).set('Authorization', authorization).send(body);
    return {
      upgrade: (body: object = { billingCycle: 'MONTHLY' }) => post('/upgrade', body),
      cancel: (body?: object) => post('/cancel', body),
      planTier: async () => {
        const { body } = await request(app)
          .get('/api/profile/me')
          .set('Authorization', authorization);
        return body.user.planTier as string;
      },
    };
  };
  return { app, patients, as };
}

describe('POST /api/subscription/upgrade', () => {
  it.each(['MONTHLY', 'YEARLY'])('activa PLUS con el ciclo %s, sin nueva sesión', async (cycle) => {
    const { as } = await setup();
    const response = await as(MARIA).upgrade({ billingCycle: cycle });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ planTier: 'PLUS' });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(await as(MARIA).planTier()).toBe('PLUS');
  });

  it('repetir la solicitud da la misma respuesta', async () => {
    const { as } = await setup();
    await as(MARIA).upgrade();
    const response = await as(MARIA).upgrade({ billingCycle: 'YEARLY' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ planTier: 'PLUS' });
  });

  it.each([
    {},
    { billingCycle: null },
    { billingCycle: '' },
    { billingCycle: 'WEEKLY' },
    { billingCycle: 'monthly' },
    { billingCycle: ['MONTHLY'] },
    { planTier: 'PLUS' },
  ])('devuelve 400 con %j y no cambia el plan', async (body) => {
    const { as } = await setup();
    const response = await as(MARIA).upgrade(body);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'VALIDATION_ERROR', message: expect.any(String) });
    expect(await as(MARIA).planTier()).toBe('FREE');
  });
});

describe('POST /api/subscription/cancel', () => {
  it('vuelve a FREE, también si se repite, y se puede activar de nuevo', async () => {
    const { as } = await setup();
    await as(MARIA).upgrade();
    for (const response of [await as(MARIA).cancel(), await as(MARIA).cancel()]) {
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ planTier: 'FREE' });
    }
    expect(await as(MARIA).planTier()).toBe('FREE');
    await as(MARIA).upgrade();
    expect(await as(MARIA).planTier()).toBe('PLUS');
  });
});

describe('Identidad en /api/subscription', () => {
  it('solo cambia la cuenta de la sesión e ignora el resto del cuerpo', async () => {
    const { as } = await setup();
    const extra = { userId: LUIS, id: LUIS };
    await as(MARIA).upgrade({ billingCycle: 'MONTHLY', planTier: 'FREE', ...extra });
    expect([await as(MARIA).planTier(), await as(LUIS).planTier()]).toEqual(['PLUS', 'FREE']);

    await as(LUIS).upgrade();
    await as(MARIA).cancel(extra);
    expect([await as(MARIA).planTier(), await as(LUIS).planTier()]).toEqual(['FREE', 'PLUS']);
  });

  it('devuelve 401 sin token o si la cuenta fue eliminada', async () => {
    const { app, patients, as } = await setup();
    patients.accounts.length = 0;
    for (const response of [
      await request(app).post('/api/subscription/upgrade').send({ billingCycle: 'MONTHLY' }),
      await request(app).post('/api/subscription/cancel'),
      await as(MARIA).upgrade(),
      await as(MARIA).cancel(),
    ]) {
      expect(response.status).toBe(401);
      expect(response.body.code).toBe('UNAUTHENTICATED');
    }
  });

  it('devuelve 401 si la cuenta se elimina justo antes de guardar', async () => {
    const { patients, as } = await setup();
    patients.update = async () => false;
    expect((await as(MARIA).upgrade()).status).toBe(401);
    expect((await as(MARIA).cancel()).status).toBe(401);
  });
});
