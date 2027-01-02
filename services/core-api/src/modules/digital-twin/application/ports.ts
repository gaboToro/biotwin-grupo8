import type { TwinZones } from '../domain/bodyZones';
import type { DailyStepCounts, TwinInput, TwinReading } from '../domain/twinInput';

export interface PatientReadings {
  // Las lecturas de todos sus exámenes, con la fecha de subida
  findAll(patientId: string): Promise<TwinReading[]>;
}

export interface PatientDailySteps {
  find(patientId: string, from: string, to: string): Promise<DailyStepCounts>;
}

export interface PatientAccounts {
  exists(patientId: string): Promise<boolean>;
}

export interface TwinEvaluator {
  // Siempre las 4 zonas. Lanza TWIN_UNAVAILABLE si no hay una respuesta válida
  evaluate(input: TwinInput): Promise<TwinZones>;
}

// Nunca falla: sin caché se vuelve a evaluar
export interface TwinCache {
  // undefined si no hay un resultado para exactamente estos datos
  get(patientId: string, input: TwinInput): Promise<TwinZones | undefined>;
  set(patientId: string, input: TwinInput, zones: TwinZones): Promise<void>;
  delete(patientId: string): Promise<void>;
}
