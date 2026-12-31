import type { DailyActivity } from './DailyActivity';

// Pasos por fecha YYYY-MM-DD; los días sin registro no aparecen
export type StepsByDate = Readonly<Record<string, number>>;

export interface IActivityRepository {
  // Si el día ya existe, conserva el mayor número de pasos y no borra el sueño
  save(patientId: string, activity: DailyActivity): Promise<void>;
  findSteps(patientId: string, from: string, to: string): Promise<StepsByDate>;
}
