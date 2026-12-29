import type { BodyMetrics } from './BodyMetrics';

export interface IBodyMetricsRepository {
  // De la más reciente a la más antigua
  findRecent(patientId: string, limit: number): Promise<BodyMetrics[]>;
}
