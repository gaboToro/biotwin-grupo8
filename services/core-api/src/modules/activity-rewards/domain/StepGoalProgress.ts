import { weekDatesOf, type WeekDates } from '../../../shared/time/activityCalendar';
import type { StepsByDate } from './IActivityRepository';

const DAILY_GOAL = 8_000;
const REQUIRED_DAYS_FOR_REWARD = 5;
// Igual que en la app
const STEPS_PER_MINUTE = 95;

const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

interface WeekDay {
  day: (typeof DAY_NAMES)[number];
  done: boolean;
  isToday: boolean;
}

// Avance de la semana en curso, de lunes a domingo
export class StepGoalProgress {
  readonly dailyGoal = DAILY_GOAL;
  readonly requiredDays = REQUIRED_DAYS_FOR_REWARD;
  private readonly week: WeekDates;

  private constructor(
    private readonly steps: StepsByDate,
    private readonly today: string
  ) {
    this.week = weekDatesOf(today);
  }

  static create(steps: StepsByDate, today: string): StepGoalProgress {
    return new StepGoalProgress(steps, today);
  }

  get todaySteps(): number {
    return this.stepsOn(this.today);
  }

  get remainingSteps(): number {
    return Math.max(0, DAILY_GOAL - this.todaySteps);
  }

  get estimatedMinutesLeft(): number {
    return Math.ceil(this.remainingSteps / STEPS_PER_MINUTE);
  }

  get weekDays(): WeekDay[] {
    return DAY_NAMES.map((day, index) => {
      const date = this.week[index]!;
      return { day, done: this.stepsOn(date) >= DAILY_GOAL, isToday: date === this.today };
    });
  }

  get completedDays(): number {
    return this.weekDays.filter(({ done }) => done).length;
  }

  get rewardsUnlocked(): boolean {
    return this.completedDays >= REQUIRED_DAYS_FOR_REWARD;
  }

  private stepsOn(date: string): number {
    return this.steps[date] ?? 0;
  }
}
