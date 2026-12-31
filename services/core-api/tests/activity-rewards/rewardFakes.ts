import type {
  RewardEmail,
  RewardMailer,
} from '../../src/modules/activity-rewards/application/ports';
import type { IActivityRepository } from '../../src/modules/activity-rewards/domain/IActivityRepository';

export const FREE = '3f0c1a52-6f0e-4a53-9d53-0d9a0f3c8b11';
export const PLUS = '8b1d7c0e-2f43-4c1b-a0a5-6f2f1f0c9d22';
export const DELETED = '11111111-1111-4111-8111-111111111111';
export const NOW = new Date('2027-01-01T15:00:00Z'); // viernes; la semana cruza de año

export const WEEK = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'];
const RECIPIENTS = new Map([
  [FREE, { email: 'maria.castro@salud.ec', hasPlus: false }],
  [PLUS, { email: 'luis.vera@salud.ec', hasPlus: true }],
]);
export const recipients = { find: async (patientId: string) => RECIPIENTS.get(patientId) };

export class FakeMailer implements RewardMailer {
  readonly send = jest.fn<Promise<void>, [RewardEmail]>(async () => undefined);
}

// Cumple la meta los primeros `days` días de la semana
export function activitiesWith(days: number): IActivityRepository {
  return {
    save: async () => undefined,
    findSteps: async (_patientId, from, to) =>
      Object.fromEntries(
        WEEK.slice(0, days)
          .filter((date) => date >= from && date <= to)
          .map((date) => [date, 8000])
      ),
  };
}
