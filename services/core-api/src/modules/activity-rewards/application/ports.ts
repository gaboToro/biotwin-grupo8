import type { StepsByDate } from '../domain/IActivityRepository';

// Solo acelera la lectura: ante cualquier fallo se comporta como si estuviera vacía
export interface WeeklyStepsCache {
  get(patientId: string, weekStart: string): Promise<StepsByDate | undefined>;
  set(patientId: string, weekStart: string, steps: StepsByDate): Promise<void>;
}

export interface PatientPlans {
  hasPlus(patientId: string): Promise<boolean>;
}
