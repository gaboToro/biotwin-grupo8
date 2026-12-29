import { activityService, rewardsService } from '../../services';
import { computeStepProgress, formatSteps, getBillingCopy } from '../stepProgress';

// Pruebas unitarias puras del Plan Semanal (05), Meta Cumplida (07) y Plus (08)
describe('computeStepProgress', () => {
  it('calcula pasos restantes y minutos cuando aún no llega a la meta', () => {
    const res = computeStepProgress(7420, 8000);
    expect(res.remaining).toBe(580);
    expect(res.estimatedMinutesLeft).toBe(7);
    expect(res.reached).toBe(false);
    expect(res.progressPct).toBeCloseTo(92.75, 2);
  });

  it('marca la meta como cumplida al alcanzar o superar 8,000 pasos', () => {
    const res = computeStepProgress(8500, 8000);
    expect(res.remaining).toBe(0);
    expect(res.estimatedMinutesLeft).toBe(0);
    expect(res.progressPct).toBe(100);
    expect(res.reached).toBe(true);
  });
});

describe('formatSteps y getBillingCopy', () => {
  it('formatea miles con coma legible', () => {
    expect(formatSteps(8000)).toBe('8,000');
    expect(formatSteps(580)).toBe('580');
  });

  it('devuelve la etiqueta correcta según el ciclo mensual o anual', () => {
    expect(getBillingCopy('MONTHLY').ctaLabel).toContain('$2.99');
    expect(getBillingCopy('YEARLY').ctaLabel).toContain('$24.99');
  });
});

describe('rewardsService.redeemReward y activityService', () => {
  it('envía el código de recompensa al correo del paciente sin exponer datos de salud', async () => {
    const res = await rewardsService.redeemReward('rew-andar-10');
    expect(res.sentToEmail).toContain('@');
    expect(res.expiresInDays).toBe(30);
  });

  it('desbloquea los premios al sincronizar 8,000 pasos', async () => {
    const plan = await activityService.syncSteps({
      date: '2026-11-14',
      steps: 8000,
      sleepHours: null,
    });
    expect(plan.rewardsUnlocked).toBe(true);
    expect(plan.rewards.every((r) => !r.locked)).toBe(true);
  });
});
