import {
  assertCanRedeem,
  RewardVoucher,
} from '../../src/modules/activity-rewards/domain/RewardVoucher';
import { generateVoucherCode } from '../../src/modules/activity-rewards/infrastructure/generateVoucherCode';

const reserve = (now: string) =>
  RewardVoucher.reserve({
    id: 'v1',
    patientId: 'p1',
    rewardId: 'rew-andar-10',
    code: 'BT-7K4M-XQ9P',
    now: new Date(now),
  });

describe('RewardVoucher', () => {
  it('vence a los 30 días exactos', () => {
    const { createdAt, expiresAt } = reserve('2027-01-01T15:00:00Z');
    expect(createdAt).toEqual(new Date('2027-01-01T15:00:00Z'));
    expect(expiresAt).toEqual(new Date('2027-01-31T15:00:00Z'));
  });

  it.each([
    ['2027-01-04T04:59:59Z', '2026-12-28'], // domingo 23:59 en Ecuador
    ['2027-01-04T05:00:00Z', '2027-01-04'], // lunes 00:00 en Ecuador
  ])('a las %s pertenece a la semana del %s', (now, weekStart) => {
    expect(reserve(now).weekStart).toBe(weekStart);
  });
});

describe('Límite semanal', () => {
  it.each([
    [false, [], 'a', undefined],
    [false, ['b'], 'a', 'WEEKLY_REWARD_LIMIT'],
    [false, ['a'], 'a', 'REWARD_ALREADY_REDEEMED'],
    [true, [], 'a', undefined],
    [true, ['b'], 'a', undefined],
    [true, ['a'], 'a', 'REWARD_ALREADY_REDEEMED'],
    [true, ['b', 'c'], 'a', 'WEEKLY_REWARD_LIMIT'],
    [false, ['b', 'c'], 'a', 'WEEKLY_REWARD_LIMIT'], // canjeó dos con PLUS y canceló
  ])('PLUS=%s, canjeados %j, pide %s: %s', (hasPlus, redeemed, rewardId, code) => {
    const check = () => assertCanRedeem(rewardId, redeemed, hasPlus);
    if (code) {
      expect(check).toThrow(expect.objectContaining({ kind: 'CONFLICT', code }));
    } else {
      expect(check).not.toThrow();
    }
  });
});

describe('generateVoucherCode', () => {
  it('genera códigos legibles, sin caracteres confusos ni repetidos', () => {
    const codes = Array.from({ length: 2_000 }, generateVoucherCode);
    for (const code of codes) {
      expect(code).toMatch(/^BT-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    }
    expect(new Set(codes).size).toBe(codes.length);
  });
});
