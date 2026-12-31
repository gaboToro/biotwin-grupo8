import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { RedeemWeeklyRewardUseCase } from '../../src/modules/activity-rewards/application/RedeemWeeklyRewardUseCase';
import { RewardVoucher } from '../../src/modules/activity-rewards/domain/RewardVoucher';
import { generateVoucherCode } from '../../src/modules/activity-rewards/infrastructure/generateVoucherCode';
import { PostgresActivityRepository } from '../../src/modules/activity-rewards/infrastructure/PostgresActivityRepository';
import { PostgresRewardVoucherRepository } from '../../src/modules/activity-rewards/infrastructure/PostgresRewardVoucherRepository';
import { createPool } from '../../src/shared/database/pool';
import { FakeMailer, NOW, WEEK } from '../activity-rewards/rewardFakes';
import { getTestDatabaseUrl } from './testDatabase';

const REWARDS = ['rew-andar-10', 'rew-gota-50', 'rew-farmacia-bp'];

describe('Canje de premios con PostgreSQL', () => {
  let pool: Pool;
  let vouchers: PostgresRewardVoucherRepository;
  let mailer: FakeMailer;
  let free: string;
  let plus: string;

  beforeAll(() => {
    pool = createPool(getTestDatabaseUrl());
    vouchers = new PostgresRewardVoucherRepository(pool);
  });
  beforeEach(async () => {
    mailer = new FakeMailer();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await pool.query('TRUNCATE patients CASCADE');
    free = await addPatient('1724589103', 'maria@salud.ec');
    plus = await addPatient('0912345675', 'luis@salud.ec');
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => pool.end());

  async function addPatient(nationalId: string, email: string): Promise<string> {
    const id = randomUUID();
    await pool.query(
      `INSERT INTO patients (id, full_name, national_id, email, password_hash)
       VALUES ($1, 'María Castro', $2, $3, 'hash')`,
      [id, nationalId, email]
    );
    for (const date of WEEK) {
      await pool.query('INSERT INTO daily_activity_logs VALUES ($1, $2, 8000)', [id, date]);
    }
    return id;
  }

  const redeem = (patientId: string, rewardId = REWARDS[0]!, now = NOW) =>
    new RedeemWeeklyRewardUseCase({
      activities: new PostgresActivityRepository(pool),
      vouchers,
      recipients: { find: async (id) => ({ email: 'x@salud.ec', hasPlus: id === plus }) },
      mailer,
      generateCode: generateVoucherCode,
      generateId: randomUUID,
      now: () => now,
    }).execute(patientId, rewardId);
  const statuses = async (patientId: string) => {
    const { rows } = await pool.query<{ status: string }>(
      'SELECT status FROM reward_vouchers WHERE patient_id = $1',
      [patientId]
    );
    return rows.map(({ status }) => status);
  };
  const reserveOnly = (patientId: string, now: Date) =>
    vouchers.reserve(
      RewardVoucher.reserve({
        id: randomUUID(),
        patientId,
        rewardId: REWARDS[0]!,
        code: generateVoucherCode(),
        now,
      }),
      () => undefined
    );

  it('guarda el cupón con su semana y vencimiento', async () => {
    await redeem(free);
    const { rows } = await pool.query(
      `SELECT patient_id, reward_id, to_char(week_start, 'YYYY-MM-DD') AS week_start, status,
              created_at, expires_at, code
       FROM reward_vouchers`
    );
    expect(rows).toEqual([
      {
        patient_id: free,
        reward_id: 'rew-andar-10',
        week_start: '2026-12-28',
        status: 'SENT',
        created_at: NOW,
        expires_at: new Date('2027-01-31T15:00:00Z'),
        code: mailer.send.mock.calls[0]![0].code,
      },
    ]);
  });

  it('10 canjes simultáneos por paciente dejan 1 en FREE y 2 en PLUS', async () => {
    // Un envío lento mantiene las reservas pendientes mientras llegan las demás
    mailer.send.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 50)));
    const attempts = [free, plus].flatMap((patientId) =>
      Array.from({ length: 10 }, (_, i) => redeem(patientId, REWARDS[i % 3]))
    );
    const results = await Promise.allSettled(attempts);
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(3);
    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toMatchObject({ kind: 'CONFLICT' });
      }
    }
    expect(await statuses(free)).toEqual(['SENT']);
    expect(await statuses(plus)).toEqual(['SENT', 'SENT']);
    expect(mailer.send).toHaveBeenCalledTimes(3);
  });

  it('un doble toque no gasta los dos premios de PLUS', async () => {
    const results = await Promise.allSettled([redeem(plus), redeem(plus)]);
    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await statuses(plus)).toEqual(['SENT']);
  });

  it('un fallo de envío permite volver a intentar', async () => {
    mailer.send.mockRejectedValueOnce(new Error('sin red'));
    await expect(redeem(free)).rejects.toMatchObject({ code: 'EMAIL_UNAVAILABLE' });
    expect(await statuses(free)).toEqual([]);
    await redeem(free);
    expect(await statuses(free)).toEqual(['SENT']);
  });

  it('una reserva abandonada deja de contar a los 2 minutos', async () => {
    await reserveOnly(free, new Date(NOW.getTime() - 119_000));
    await expect(redeem(free, REWARDS[1])).rejects.toMatchObject({ code: 'WEEKLY_REWARD_LIMIT' });
    await redeem(free, REWARDS[0], new Date(NOW.getTime() + 2_000));
    expect(await statuses(free)).toEqual(['SENT']);
  });

  it('en la semana siguiente se puede volver a canjear', async () => {
    await redeem(free);
    await expect(reserveOnly(free, new Date('2027-01-04T05:00:00Z'))).resolves.toBeUndefined();
    expect(await statuses(free)).toHaveLength(2);
  });

  it('da error de sesión si la cuenta se eliminó', async () => {
    await expect(reserveOnly(randomUUID(), NOW)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('se borra junto con el paciente', async () => {
    await redeem(free);
    await pool.query('DELETE FROM patients');
    expect(await statuses(free)).toEqual([]);
  });
});
