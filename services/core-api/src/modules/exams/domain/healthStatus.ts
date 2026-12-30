export type HealthStatus = 'OPTIMAL' | 'ATTENTION' | 'HIGH';

const SEVERITY: Record<HealthStatus, number> = { OPTIMAL: 0, ATTENTION: 1, HIGH: 2 };

export function worstStatus(first: HealthStatus, ...others: HealthStatus[]): HealthStatus {
  return others.reduce(
    (worst, status) => (SEVERITY[status] > SEVERITY[worst] ? status : worst),
    first
  );
}
