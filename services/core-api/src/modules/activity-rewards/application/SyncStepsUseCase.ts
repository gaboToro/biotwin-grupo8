import { todayInEcuador, weekDatesOf } from '../../../shared/time/activityCalendar';
import { DailyActivity } from '../domain/DailyActivity';
import type { IActivityRepository } from '../domain/IActivityRepository';
import { buildPlan, type ActivityPlan } from './buildPlan';
import type { PatientPlans, WeeklyStepsCache } from './ports';

interface Dependencies {
  activities: IActivityRepository;
  cache: WeeklyStepsCache;
  plans: PatientPlans;
  now: () => Date;
}

interface SyncStepsInput {
  date: string;
  steps: number;
  sleepHours: number | null;
}

export class SyncStepsUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute(patientId: string, input: SyncStepsInput): Promise<ActivityPlan> {
    const today = todayInEcuador(this.deps.now());
    const activity = DailyActivity.create(input, today);
    // El sueño es exclusivo de PLUS; con FREE se ignora y los pasos se guardan igual
    const keepsSleep = activity.sleepHours === null || (await this.deps.plans.hasPlus(patientId));
    await this.deps.activities.save(patientId, keepsSleep ? activity : activity.withoutSleep());

    // Se lee de la base y no de la caché: el envío pudo ser menor que lo ya guardado
    const week = weekDatesOf(today);
    const steps = await this.deps.activities.findSteps(patientId, week[0], week[6]);
    await this.deps.cache.set(patientId, week[0], steps);
    return buildPlan(steps, today);
  }
}
