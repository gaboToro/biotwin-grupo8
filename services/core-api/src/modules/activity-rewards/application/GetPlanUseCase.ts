import { todayInEcuador, weekDatesOf } from '../../../shared/time/activityCalendar';
import type { IActivityRepository } from '../domain/IActivityRepository';
import { buildPlan, type ActivityPlan } from './buildPlan';
import type { WeeklyStepsCache } from './ports';

interface Dependencies {
  activities: IActivityRepository;
  cache: WeeklyStepsCache;
  now: () => Date;
}

export class GetPlanUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute(patientId: string): Promise<ActivityPlan> {
    const today = todayInEcuador(this.deps.now());
    const week = weekDatesOf(today);
    const cached = await this.deps.cache.get(patientId, week[0]);
    if (cached) {
      return buildPlan(cached, today);
    }
    const steps = await this.deps.activities.findSteps(patientId, week[0], week[6]);
    await this.deps.cache.set(patientId, week[0], steps);
    return buildPlan(steps, today);
  }
}
