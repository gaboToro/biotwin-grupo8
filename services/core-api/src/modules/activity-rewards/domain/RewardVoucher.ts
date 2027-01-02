import { todayInEcuador, weekDatesOf } from '../../../shared/time/activityCalendar';
import { RewardAlreadyRedeemedError, WeeklyRewardLimitError } from './errors';

export const VOUCHER_VALIDITY_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const WEEKLY_LIMIT = { FREE: 1, PLUS: 2 } as const;

interface NewVoucherData {
  id: string;
  patientId: string;
  rewardId: string;
  code: string;
  now: Date;
}

// Código de un premio, canjeado en una semana concreta
export class RewardVoucher {
  private constructor(
    readonly id: string,
    readonly patientId: string,
    readonly rewardId: string,
    readonly code: string,
    readonly weekStart: string, // lunes, YYYY-MM-DD
    readonly createdAt: Date,
    readonly expiresAt: Date
  ) {}

  static reserve({ id, patientId, rewardId, code, now }: NewVoucherData): RewardVoucher {
    const [weekStart] = weekDatesOf(todayInEcuador(now));
    const expiresAt = new Date(now.getTime() + VOUCHER_VALIDITY_DAYS * DAY_MS);
    return new RewardVoucher(id, patientId, rewardId, code, weekStart, now, expiresAt);
  }
}

// `redeemed` son los premios ya canjeados por el paciente en la misma semana
export function assertCanRedeem(
  rewardId: string,
  redeemed: readonly string[],
  hasPlus: boolean
): void {
  // Primero el repetido: así un doble toque no gasta los dos premios de PLUS
  if (redeemed.includes(rewardId)) {
    throw new RewardAlreadyRedeemedError();
  }
  if (redeemed.length >= (hasPlus ? WEEKLY_LIMIT.PLUS : WEEKLY_LIMIT.FREE)) {
    throw new WeeklyRewardLimitError();
  }
}
