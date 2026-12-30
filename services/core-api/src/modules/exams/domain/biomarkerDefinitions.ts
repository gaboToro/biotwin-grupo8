import { TargetRange } from './TargetRange';

export type BiomarkerCode = 'GLUCOSE' | 'HBA1C' | 'TRIGLYCERIDES' | 'CREATININE' | 'BP';

// Dentro de `target` es OPTIMAL; fuera de `target` pero dentro de `attention`, ATTENTION;
// fuera de ambos, HIGH
export interface Thresholds {
  target: TargetRange;
  attention: TargetRange;
}

interface BiomarkerDefinition {
  unit: string;
  // Uno por componente: la presión tiene dos, en el orden sistólica y diastólica
  thresholds: readonly Thresholds[];
}

const range = TargetRange.create;

// Única fuente de los umbrales clínicos (DOC-05).
//
// PENDIENTE DE CONFIRMAR POR EL EQUIPO: DOC-05 no define los valores por debajo de la meta.
// Los límites inferiores (`from`) de `attention` y los de la presión son provisionales
// y coinciden con ai-rag-api (app/predictor/thresholds.py).
export const BIOMARKER_DEFINITIONS: Readonly<Record<BiomarkerCode, BiomarkerDefinition>> = {
  GLUCOSE: {
    unit: 'mg/dL',
    thresholds: [
      { target: range({ from: 70, below: 100 }), attention: range({ from: 70, below: 126 }) },
    ],
  },
  HBA1C: {
    unit: '%',
    thresholds: [{ target: range({ below: 5.7 }), attention: range({ below: 6.5 }) }],
  },
  TRIGLYCERIDES: {
    unit: 'mg/dL',
    thresholds: [{ target: range({ below: 150 }), attention: range({ below: 200 }) }],
  },
  CREATININE: {
    unit: 'mg/dL',
    thresholds: [
      { target: range({ from: 0.6, upTo: 1.1 }), attention: range({ from: 0.5, upTo: 1.3 }) },
    ],
  },
  BP: {
    unit: 'mmHg',
    thresholds: [
      { target: range({ from: 90, below: 120 }), attention: range({ from: 90, below: 140 }) },
      { target: range({ from: 60, below: 80 }), attention: range({ from: 60, below: 90 }) },
    ],
  },
};
