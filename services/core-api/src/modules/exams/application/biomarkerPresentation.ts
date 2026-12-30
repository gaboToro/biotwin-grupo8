import type { BiomarkerReading } from '../domain/BiomarkerReading';
import type { BiomarkerCode } from '../domain/biomarkerDefinitions';
import type { HealthStatus } from '../domain/healthStatus';

interface Scale {
  scaleMin: number;
  scaleTargetMin: number;
  scaleTargetMax: number;
  scaleMax: number;
}

interface Presentation {
  name: string;
  targetLabel: string;
  scale?: Scale; // sin escala, la app no dibuja la regla
}

// Textos para el paciente, en el orden en que se muestran. No clasifican: eso lo hace el dominio
const PRESENTATIONS: Readonly<Record<BiomarkerCode, Presentation>> = {
  TRIGLYCERIDES: {
    name: 'Triglicéridos (grasas)',
    targetLabel: 'Meta: menos de 150',
    scale: { scaleMin: 0, scaleTargetMin: 0, scaleTargetMax: 150, scaleMax: 300 },
  },
  HBA1C: {
    name: 'HbA1c (azúcar 3 meses)',
    targetLabel: 'Meta: menos de 5.7',
    scale: { scaleMin: 4, scaleTargetMin: 4, scaleTargetMax: 5.7, scaleMax: 8 },
  },
  GLUCOSE: {
    name: 'Glucosa en ayunas',
    targetLabel: 'Meta: de 70 a 99',
    scale: { scaleMin: 50, scaleTargetMin: 70, scaleTargetMax: 99, scaleMax: 160 },
  },
  BP: { name: 'Presión arterial', targetLabel: 'Meta: de 90/60 a 119/79' },
  CREATININE: { name: 'Creatinina (riñones)', targetLabel: 'Meta: de 0.6 a 1.1' },
};

export interface PresentedBiomarker extends Partial<Scale> {
  code: BiomarkerCode;
  name: string;
  value: number | string;
  unit: string;
  targetLabel: string;
  status: HealthStatus;
  inTarget: boolean;
}

export function presentBiomarkers(readings: readonly BiomarkerReading[]): PresentedBiomarker[] {
  return Object.entries(PRESENTATIONS).flatMap(([code, { name, targetLabel, scale }]) =>
    readings
      .filter((reading) => reading.code === code)
      .map((reading) => ({
        code: reading.code,
        name,
        value: reading.value,
        unit: reading.unit,
        targetLabel,
        status: reading.status,
        inTarget: reading.inTarget,
        ...scale,
      }))
  );
}
