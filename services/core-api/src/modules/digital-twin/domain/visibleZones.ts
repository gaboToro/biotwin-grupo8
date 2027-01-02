import type { BodyZoneSummary, TwinZones } from './bodyZones';
import type { TwinBiomarkerCode } from './twinInput';

interface AvailableData {
  codes: readonly TwinBiomarkerCode[];
  hasSteps: boolean;
}

// Basta con uno de estos biomarcadores para mostrar la zona
const REQUIRED_CODES: Record<Exclude<BodyZoneSummary['zone'], 'MUSCLE'>, TwinBiomarkerCode[]> = {
  HEART: ['BP'],
  METABOLISM: ['GLUCOSE', 'HBA1C'],
  KIDNEYS: ['CREATININE'],
};

const isAlert = ({ status, requiresDoctor }: BodyZoneSummary) =>
  status !== 'OPTIMAL' || requiresDoctor;

// La IA marca OPTIMAL las zonas sin datos: mostrarlas daría una tranquilidad falsa.
// Una alerta nunca se oculta, salvo en MUSCLE, donde solo indicaría que faltan pasos
export function selectVisibleZones(
  zones: TwinZones,
  { codes, hasSteps }: AvailableData
): BodyZoneSummary[] {
  return zones.filter((summary) =>
    summary.zone === 'MUSCLE'
      ? hasSteps
      : isAlert(summary) || REQUIRED_CODES[summary.zone].some((code) => codes.includes(code))
  );
}
