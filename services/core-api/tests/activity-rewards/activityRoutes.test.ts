import { Router } from 'express';
import request from 'supertest';
import { createApiRouter } from '../../src/apiRouter';
import { GetPlanUseCase } from '../../src/modules/activity-rewards/application/GetPlanUseCase';
import type { WeeklyStepsCache } from '../../src/modules/activity-rewards/application/ports';
import { SyncStepsUseCase } from '../../src/modules/activity-rewards/application/SyncStepsUseCase';
import type { DailyActivity } from '../../src/modules/activity-rewards/domain/DailyActivity';
import type {
  IActivityRepository,
  StepsByDate,
} from '../../src/modules/activity-rewards/domain/IActivityRepository';
import { createActivityRouter } from '../../src/modules/activity-rewards/infrastructure/activityRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { createRequireAuth } from '../../src/shared/auth/requireAuth';
import { UnauthenticatedError } from '../../src/shared/errors/UnauthenticatedError';
import { buildTestApp } from '../testApp';

const FREE = '3f0c1a52-6f0e-4a53-9d53-0d9a0f3c8b11';
const PLUS = '8b1d7c0e-2f43-4c1b-a0a5-6f2f1f0c9d22';
const TODAY = '2026-12-30'; // miércoles

class InMemoryActivityRepository implements IActivityRepository {
  readonly rows = new Map<string, { steps: number; sleepHours: number | null }>();

  async save(patientId: string, { date, steps, sleepHours }: DailyActivity): Promise<void> {
    const key = `${patientId}|${date}`;
    const previous = this.rows.get(key);
    this.rows.set(key, {
      steps: Math.max(steps, previous?.steps ?? 0),
      sleepHours: sleepHours ?? previous?.sleepHours ?? null,
    });
  }

  async findSteps(patientId: string, from: string, to: string): Promise<StepsByDate> {
    const entries = [...this.rows].map(([key, { steps }]) => [...key.split('|'), steps] as const);
    return Object.fromEntries(
      entries
        .filter(([owner, date]) => owner === patientId && date! >= from && date! <= to)
        .map(([, date, steps]) => [date, steps])
    );
  }
}

class InMemoryCache implements WeeklyStepsCache {
  readonly values = new Map<string, { weekStart: string; steps: StepsByDate }>();

  async get(patientId: string, weekStart: string): Promise<StepsByDate | undefined> {
    const value = this.values.get(patientId);
    return value?.weekStart === weekStart ? value.steps : undefined;
  }

  async set(patientId: string, weekStart: string, steps: StepsByDate): Promise<void> {
    this.values.set(patientId, { weekStart, steps });
  }
}

const reward = (id: string, title: string, sponsor: string, locked: boolean) => ({
  id,
  title,
  sponsor,
  validityLabel: `${sponsor}. Vence en 30 días.`,
  locked,
});
const rewards = (locked: boolean) => [
  reward('rew-andar-10', '10 % en zapatos para caminar', 'Ofrecido por Andar', locked),
  reward('rew-gota-50', 'Botella de agua a mitad de precio', 'Ofrecido por Gota', locked),
  reward('rew-farmacia-bp', 'Toma de presión gratis', 'En farmacias aliadas', locked),
];
const week = (done: string[], today = 'Mié') =>
  ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => ({
    day,
    done: done.includes(day),
    isToday: day === today,
  }));

function setup() {
  const tokens = new JwtService({
    secret: 'clave-de-prueba-con-mas-de-32-caracteres',
    expiresIn: '7d',
  });
  const activities = new InMemoryActivityRepository();
  const cache = new InMemoryCache();
  const hasPlus = jest.fn(async (patientId: string) => patientId === PLUS);
  const clock = { now: new Date(`${TODAY}T15:00:00Z`) };
  const deps = { activities, cache, now: () => clock.now };
  const app = buildTestApp({
    apiRouter: createApiRouter({
      authRouter: Router(),
      requireAuth: createRequireAuth(tokens, async () => true),
      protectedRouters: {
        '/activity': createActivityRouter({
          getPlan: new GetPlanUseCase(deps),
          syncSteps: new SyncStepsUseCase({ ...deps, plans: { hasPlus } }),
        }),
      },
    }),
  });
  const as = (patientId: string) => {
    const authorization = `Bearer ${tokens.issue(patientId)}`;
    return {
      plan: () => request(app).get('/api/activity/plan').set('Authorization', authorization),
      sync: (body: object) =>
        request(app).post('/api/activity/steps').set('Authorization', authorization).send(body),
    };
  };
  return { app, activities, cache, hasPlus, clock, as };
}

describe('/api/activity', () => {
  it('devuelve un plan vacío válido y no guarda nada', async () => {
    const { activities, as } = setup();
    const response = await as(FREE).plan();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      todaySteps: 0,
      dailyGoal: 8000,
      remainingSteps: 8000,
      estimatedMinutesLeft: 85,
      completedDaysThisWeek: 0,
      requiredDaysForReward: 5,
      weekDays: week([]),
      rewardsUnlocked: false,
      rewards: rewards(true),
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(activities.rows.size).toBe(0);
  });

  it('guarda los pasos y responde lo mismo que la lectura', async () => {
    const { as } = setup();
    const patient = as(FREE);
    await patient.sync({ date: '2026-12-28', steps: 8000, sleepHours: null });
    await patient.sync({ date: '2026-12-29', steps: 9000, sleepHours: null });
    const response = await patient.sync({ date: TODAY, steps: 7420, sleepHours: null });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      todaySteps: 7420,
      dailyGoal: 8000,
      remainingSteps: 580,
      estimatedMinutesLeft: 7,
      completedDaysThisWeek: 2,
      requiredDaysForReward: 5,
      weekDays: week(['Lun', 'Mar']),
      rewardsUnlocked: false,
      rewards: rewards(true),
    });
    expect((await patient.plan()).body).toEqual(response.body);
  });

  it('todaySteps es el de hoy aunque se envíe un día anterior', async () => {
    const { as } = setup();
    const response = await as(FREE).sync({ date: '2026-12-29', steps: 9000, sleepHours: null });
    expect(response.body).toMatchObject({ todaySteps: 0, completedDaysThisWeek: 1 });
  });

  it('acepta un día de la semana pasada sin contarlo en esta', async () => {
    const { activities, as } = setup();
    const response = await as(FREE).sync({ date: '2026-12-24', steps: 9000, sleepHours: null });
    expect(response.status).toBe(200);
    expect(response.body.completedDaysThisWeek).toBe(0);
    expect(activities.rows.size).toBe(1);
  });

  it('desbloquea los premios al quinto día', async () => {
    const { clock, as } = setup();
    clock.now = new Date('2027-01-01T15:00:00Z');
    const patient = as(FREE);
    for (const date of ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']) {
      const { body } = await patient.sync({ date, steps: 8000, sleepHours: null });
      expect(body.rewardsUnlocked).toBe(false);
    }
    const { body } = await patient.sync({ date: '2027-01-01', steps: 8000, sleepHours: null });
    expect(body).toMatchObject({ rewardsUnlocked: true, rewards: rewards(false) });
  });

  it('a medianoche de Ecuador cambia de día aunque la semana siga en caché', async () => {
    const { clock, as } = setup();
    const patient = as(FREE);
    clock.now = new Date('2026-12-31T04:59:00Z');
    await patient.sync({ date: TODAY, steps: 8000, sleepHours: null });
    clock.now = new Date('2026-12-31T05:00:00Z');
    const { body } = await patient.plan();
    expect(body).toMatchObject({ todaySteps: 0, weekDays: week(['Mié'], 'Jue') });
  });

  it('lee de la caché y, si se vacía, del repositorio', async () => {
    const { activities, cache, as } = setup();
    const patient = as(FREE);
    await patient.sync({ date: TODAY, steps: 5000, sleepHours: null });
    const find = jest.spyOn(activities, 'findSteps');
    expect((await patient.plan()).body.todaySteps).toBe(5000);
    expect(find).not.toHaveBeenCalled();

    cache.values.clear();
    expect((await patient.plan()).body.todaySteps).toBe(5000);
    expect(find).toHaveBeenCalledTimes(1);
    await patient.plan();
    expect(find).toHaveBeenCalledTimes(1);
  });

  it('los pasos de un paciente no aparecen en el plan de otro', async () => {
    const { as } = setup();
    await as(FREE).sync({ date: TODAY, steps: 9000, sleepHours: null });
    await as(FREE).plan();
    expect((await as(PLUS).plan()).body.todaySteps).toBe(0);
  });

  it('guarda el sueño solo con PLUS y consulta el plan solo si hace falta', async () => {
    const { activities, hasPlus, as } = setup();
    await as(PLUS).sync({ date: TODAY, steps: 1, sleepHours: null });
    expect(hasPlus).not.toHaveBeenCalled();

    await as(PLUS).sync({ date: TODAY, steps: 100, sleepHours: 7.5 });
    const free = await as(FREE).sync({ date: TODAY, steps: 100, sleepHours: 7.5 });
    expect(free.status).toBe(200);
    expect(activities.rows.get(`${PLUS}|${TODAY}`)).toEqual({ steps: 100, sleepHours: 7.5 });
    expect(activities.rows.get(`${FREE}|${TODAY}`)).toEqual({ steps: 100, sleepHours: null });
  });

  it.each([
    [{ steps: -1 }, 'VALIDATION_ERROR'],
    [{ steps: 100_001 }, 'VALIDATION_ERROR'],
    [{ steps: 10.5 }, 'VALIDATION_ERROR'],
    [{ steps: '100' }, 'VALIDATION_ERROR'],
    [{ steps: undefined }, 'VALIDATION_ERROR'],
    [{ sleepHours: 25 }, 'VALIDATION_ERROR'],
    [{ sleepHours: '7' }, 'VALIDATION_ERROR'],
    [{ date: undefined }, 'VALIDATION_ERROR'],
    [{ date: '2026-12-31' }, 'INVALID_ACTIVITY_DATE'],
    [{ date: '2026-12-23' }, 'INVALID_ACTIVITY_DATE'],
    [{ date: '2026-02-30' }, 'INVALID_ACTIVITY_DATE'],
  ])('devuelve 400 con %j', async (overrides, code) => {
    const { activities, as } = setup();
    const response = await as(FREE).sync({
      date: TODAY,
      steps: 100,
      sleepHours: null,
      ...overrides,
    });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code, message: expect.any(String) });
    expect(activities.rows.size).toBe(0);
  });

  it('devuelve 401 sin token o si la cuenta fue eliminada', async () => {
    const { app, activities, as } = setup();
    activities.save = () => Promise.reject(new UnauthenticatedError());
    for (const response of [
      await request(app).get('/api/activity/plan'),
      await request(app).post('/api/activity/steps').send({}),
      await as(FREE).sync({ date: TODAY, steps: 100, sleepHours: null }),
    ]) {
      expect(response.status).toBe(401);
      expect(response.body.code).toBe('UNAUTHENTICATED');
    }
  });
});
