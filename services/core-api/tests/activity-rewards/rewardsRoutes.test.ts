import { Router } from 'express';
import request from 'supertest';
import { createApiRouter } from '../../src/apiRouter';
import { RedeemWeeklyRewardUseCase } from '../../src/modules/activity-rewards/application/RedeemWeeklyRewardUseCase';
import type { IRewardVoucherRepository } from '../../src/modules/activity-rewards/domain/IRewardVoucherRepository';
import type { RewardVoucher } from '../../src/modules/activity-rewards/domain/RewardVoucher';
import { createRewardsRouter } from '../../src/modules/activity-rewards/infrastructure/rewardsRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { createRequireAuth } from '../../src/shared/auth/requireAuth';
import { buildTestApp } from '../testApp';
import { activitiesWith, DELETED, FakeMailer, FREE, NOW, PLUS, recipients } from './rewardFakes';

const CODE = 'BT-7K4M-XQ9P';

class InMemoryVoucherRepository implements IRewardVoucherRepository {
  vouchers: Array<{ voucher: RewardVoucher; status: 'PENDING' | 'SENT' }> = [];

  async reserve(voucher: RewardVoucher, check: (redeemed: string[]) => void): Promise<void> {
    check(
      this.vouchers
        .filter(
          ({ voucher: other }) =>
            other.patientId === voucher.patientId && other.weekStart === voucher.weekStart
        )
        .map(({ voucher: other }) => other.rewardId)
    );
    this.vouchers.push({ voucher, status: 'PENDING' });
  }

  async markSent(id: string): Promise<void> {
    this.vouchers.find(({ voucher }) => voucher.id === id)!.status = 'SENT';
  }

  async release(id: string): Promise<void> {
    this.vouchers = this.vouchers.filter(({ voucher }) => voucher.id !== id);
  }
}

function setup(completedDays = 5) {
  const tokens = new JwtService({
    secret: 'clave-de-prueba-con-mas-de-32-caracteres',
    expiresIn: '7d',
  });
  const vouchers = new InMemoryVoucherRepository();
  const mailer = new FakeMailer();
  const clock = { now: NOW };
  let nextId = 0;
  const redeemReward = new RedeemWeeklyRewardUseCase({
    activities: activitiesWith(completedDays),
    vouchers,
    recipients,
    mailer,
    generateCode: () => CODE,
    generateId: () => `voucher-${(nextId += 1)}`,
    now: () => clock.now,
  });
  const app = buildTestApp({
    apiRouter: createApiRouter({
      authRouter: Router(),
      requireAuth: createRequireAuth(tokens, async () => true),
      protectedRouters: { '/rewards': createRewardsRouter({ redeemReward }) },
    }),
  });
  const redeem = (patientId: string, body: object = { rewardId: 'rew-andar-10' }) =>
    request(app)
      .post('/api/rewards/redeem')
      .set('Authorization', `Bearer ${tokens.issue(patientId)}`)
      .send(body);
  return { app, vouchers, mailer, clock, redeem };
}

describe('POST /api/rewards/redeem', () => {
  let logSpy: jest.SpyInstance;
  beforeEach(() => {
    logSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => logSpy.mockRestore());

  it('envía el código por correo y no lo incluye en la respuesta', async () => {
    const { vouchers, mailer, redeem } = setup();
    const response = await redeem(FREE);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      sentToEmail: 'maria.castro@salud.ec',
      expiresInDays: 30,
      message:
        'Enviamos tu código a maria.castro@salud.ec. La marca solo recibe el código, no tus datos de salud.',
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(mailer.send.mock.calls).toEqual([
      [
        {
          to: 'maria.castro@salud.ec',
          reward: expect.objectContaining({ id: 'rew-andar-10' }),
          code: CODE,
          expiresAt: new Date('2027-01-31T15:00:00Z'),
        },
      ],
    ]);
    expect(vouchers.vouchers).toMatchObject([
      { status: 'SENT', voucher: { patientId: FREE, weekStart: '2026-12-28' } },
    ]);
  });

  it.each([
    [400, 'VALIDATION_ERROR', FREE, {}],
    [400, 'VALIDATION_ERROR', FREE, { rewardId: 5 }],
    [404, 'REWARD_NOT_FOUND', FREE, { rewardId: 'rew-inventado' }],
    [401, 'UNAUTHENTICATED', DELETED, { rewardId: 'rew-andar-10' }],
  ])('devuelve %d %s', async (status, code, patientId, body) => {
    const { mailer, redeem } = setup();
    const response = await redeem(patientId, body);
    expect(response.status).toBe(status);
    expect(response.body).toEqual({ code, message: expect.any(String) });
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it('devuelve 401 sin token', async () => {
    const { app } = setup();
    expect((await request(app).post('/api/rewards/redeem').send({})).status).toBe(401);
  });

  it('con 4 días cumplidos el premio sigue bloqueado', async () => {
    const { vouchers, mailer, redeem } = setup(4);
    const response = await redeem(PLUS);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('REWARD_LOCKED');
    expect(vouchers.vouchers).toHaveLength(0);
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it('aplica el límite de cada plan sin mezclar pacientes', async () => {
    const { mailer, redeem } = setup();
    const codes = async (patientId: string) => {
      const results = [];
      for (const rewardId of ['rew-andar-10', 'rew-andar-10', 'rew-gota-50', 'rew-farmacia-bp']) {
        const { status, body } = await redeem(patientId, { rewardId });
        results.push(status === 200 ? 200 : body.code);
      }
      return results;
    };
    expect(await codes(FREE)).toEqual([
      200,
      'REWARD_ALREADY_REDEEMED',
      'WEEKLY_REWARD_LIMIT',
      'WEEKLY_REWARD_LIMIT',
    ]);
    expect(await codes(PLUS)).toEqual([200, 'REWARD_ALREADY_REDEEMED', 200, 'WEEKLY_REWARD_LIMIT']);
    expect(mailer.send).toHaveBeenCalledTimes(3);
  });

  it('si falla el envío devuelve 503, no consume el canje ni registra datos', async () => {
    const { vouchers, mailer, redeem } = setup();
    mailer.send.mockRejectedValueOnce(new Error(`550 maria.castro@salud.ec ${CODE}`));
    const response = await redeem(FREE);
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ code: 'EMAIL_UNAVAILABLE', message: expect.any(String) });
    expect(vouchers.vouchers).toHaveLength(0);
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logSpy.mock.calls)).not.toMatch(/maria|BT-/);

    expect((await redeem(FREE)).status).toBe(200);
  });

  it('si tampoco se puede liberar la reserva, el error sigue siendo 503', async () => {
    const { vouchers, mailer, redeem } = setup();
    mailer.send.mockRejectedValueOnce(new Error('sin red'));
    vouchers.release = () => Promise.reject(new Error('sin base'));
    expect((await redeem(FREE)).body.code).toBe('EMAIL_UNAVAILABLE');
  });

  it('si el correo salió pero falla la confirmación, responde con éxito y lo registra', async () => {
    const { vouchers, redeem } = setup();
    vouchers.markSent = () => Promise.reject(new Error('sin base'));
    expect((await redeem(FREE)).status).toBe(200);
    expect(logSpy).toHaveBeenCalledTimes(1);
  });
});
