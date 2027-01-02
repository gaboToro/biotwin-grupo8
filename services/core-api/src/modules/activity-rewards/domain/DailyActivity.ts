import { addDays, isCalendarDate } from '../../../shared/time/activityCalendar';
import { InvalidActivityDateError, InvalidActivityError } from './errors';

// Coinciden con los CHECK de daily_activity_logs; el máximo de pasos, también con ai-rag-api
const MAX_STEPS = 100_000;
const MAX_SLEEP_HOURS = 24;
// Para teléfonos que estuvieron sin conexión
const MAX_DAYS_BACK = 6;

interface DailyActivityData {
  date: string; // YYYY-MM-DD
  steps: number;
  sleepHours: number | null;
}

// Actividad de un día, enviada por el teléfono
export class DailyActivity {
  private constructor(
    readonly date: string,
    readonly steps: number,
    readonly sleepHours: number | null
  ) {}

  static create({ date, steps, sleepHours }: DailyActivityData, today: string): DailyActivity {
    if (!isCalendarDate(date) || date > today || date < addDays(today, -MAX_DAYS_BACK)) {
      throw new InvalidActivityDateError();
    }
    const validSteps = Number.isInteger(steps) && steps >= 0 && steps <= MAX_STEPS;
    const validSleep = sleepHours === null || (sleepHours >= 0 && sleepHours <= MAX_SLEEP_HOURS);
    if (!validSteps || !validSleep) {
      throw new InvalidActivityError();
    }
    return new DailyActivity(date, steps, sleepHours);
  }

  withoutSleep(): DailyActivity {
    return new DailyActivity(this.date, this.steps, null);
  }
}
