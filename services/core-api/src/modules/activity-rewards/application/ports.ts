import type { StepsByDate } from '../domain/IActivityRepository';
import type { RewardCatalogItem } from '../domain/RewardCatalogItem';

// Solo acelera la lectura: ante cualquier fallo se comporta como si estuviera vacía
export interface WeeklyStepsCache {
  get(patientId: string, weekStart: string): Promise<StepsByDate | undefined>;
  set(patientId: string, weekStart: string, steps: StepsByDate): Promise<void>;
}

export interface PatientPlans {
  hasPlus(patientId: string): Promise<boolean>;
}

export interface RewardRecipients {
  // undefined si la cuenta ya no existe
  find(patientId: string): Promise<{ email: string; hasPlus: boolean } | undefined>;
}

export interface RewardEmail {
  to: string;
  reward: RewardCatalogItem;
  code: string;
  expiresAt: Date;
}

export interface RewardMailer {
  // Falla si el correo no se pudo entregar al servidor en un tiempo razonable
  send(email: RewardEmail): Promise<void>;
}
