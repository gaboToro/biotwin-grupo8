import { BIOMARKER_DEFINITIONS, type BiomarkerCode, type Thresholds } from './biomarkerDefinitions';
import { worstStatus, type HealthStatus } from './healthStatus';

function classifyComponent(value: number, { target, attention }: Thresholds): HealthStatus {
  if (target.contains(value)) return 'OPTIMAL';
  return attention.contains(value) ? 'ATTENTION' : 'HIGH';
}

// Domain Service. Recibe un valor, o sistólica y diastólica para la presión: cuenta la peor
export function classifyBiomarker(
  code: BiomarkerCode,
  components: readonly [number, ...number[]]
): HealthStatus {
  const { thresholds } = BIOMARKER_DEFINITIONS[code];
  const statuses = thresholds.map((limits, index) =>
    // Un componente ausente daría NaN, que ningún rango contiene: nunca resulta OPTIMAL
    classifyComponent(components[index] ?? Number.NaN, limits)
  );
  return worstStatus('OPTIMAL', ...statuses);
}
