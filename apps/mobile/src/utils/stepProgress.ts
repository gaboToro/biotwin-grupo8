import { BillingCycle } from '../types';

export const AVERAGE_STEPS_PER_MINUTE = 95;

export interface StepProgressSummary {
  steps: number;
  dailyGoal: number;
  remaining: number;
  estimatedMinutesLeft: number;
  progressPct: number;
  reached: boolean;
}

export function computeStepProgress(currentSteps: number, dailyGoal: number): StepProgressSummary {
  const safeGoal = Math.max(1, dailyGoal);
  const steps = Math.max(0, Math.round(currentSteps));
  const remaining = Math.max(0, safeGoal - steps);
  const estimatedMinutesLeft = Math.ceil(remaining / AVERAGE_STEPS_PER_MINUTE);
  const progressPct = Math.min(100, Math.max(0, (steps / safeGoal) * 100));

  return {
    steps,
    dailyGoal: safeGoal,
    remaining,
    estimatedMinutesLeft,
    progressPct,
    reached: steps >= safeGoal,
  };
}

export function formatSteps(value: number): string {
  return Math.max(0, Math.round(value)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function getBillingCopy(cycle: BillingCycle): {
  ctaLabel: string;
  priceLabel: string;
} {
  if (cycle === 'YEARLY') {
    return {
      priceLabel: '$24.99',
      ctaLabel: 'Suscribirme por $24.99 al año',
    };
  }
  return {
    priceLabel: '$2.99',
    ctaLabel: 'Suscribirme por $2.99 al mes',
  };
}
