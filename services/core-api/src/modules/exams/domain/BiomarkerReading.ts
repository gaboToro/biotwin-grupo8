import { BIOMARKER_DEFINITIONS, type BiomarkerCode } from './biomarkerDefinitions';
import { classifyBiomarker } from './classifyBiomarker';
import { InvalidExamDataError } from './errors';
import type { HealthStatus } from './healthStatus';

export interface BloodPressure {
  systolic: number;
  diastolic: number;
}

interface BiomarkerReadingData {
  code: BiomarkerCode;
  value: number | string; // la presión llega como "118/76"
  unit: string;
}

const BLOOD_PRESSURE_REGEX = /^(\d{2,3})\/(\d{2,3})$/;

function parseBloodPressure(value: number | string): BloodPressure {
  const match = typeof value === 'string' ? BLOOD_PRESSURE_REGEX.exec(value) : null;
  const systolic = Number(match?.[1]);
  const diastolic = Number(match?.[2]);
  // Si no hubo coincidencia son NaN y ninguna comparación se cumple
  if (!(diastolic > 0 && systolic > diastolic)) {
    throw new InvalidExamDataError('BP: se espera "sistólica/diastólica", con la sistólica mayor');
  }
  return { systolic, diastolic };
}

function parseNumber(code: BiomarkerCode, value: number | string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new InvalidExamDataError(`${code}: se espera un número finito mayor que cero`);
  }
  return value;
}

// Resultado de un biomarcador. El estado se calcula siempre a partir del valor
export class BiomarkerReading {
  readonly status: HealthStatus;

  private constructor(
    readonly code: BiomarkerCode,
    private readonly measurement: number | BloodPressure,
    readonly unit: string
  ) {
    this.status = classifyBiomarker(
      code,
      typeof measurement === 'number'
        ? [measurement]
        : [measurement.systolic, measurement.diastolic]
    );
  }

  static create({ code, value, unit }: BiomarkerReadingData): BiomarkerReading {
    // El código viene de una lectura automática: el tipo no garantiza que exista
    if (!Object.hasOwn(BIOMARKER_DEFINITIONS, code)) {
      throw new InvalidExamDataError('Biomarcador desconocido');
    }
    // No se convierte: un valor en otra unidad daría una clasificación falsa
    if (unit !== BIOMARKER_DEFINITIONS[code].unit) {
      throw new InvalidExamDataError(`${code}: unidad inesperada`);
    }
    const measurement = code === 'BP' ? parseBloodPressure(value) : parseNumber(code, value);
    return new BiomarkerReading(code, measurement, unit);
  }

  get value(): number | string {
    return typeof this.measurement === 'number'
      ? this.measurement
      : `${this.measurement.systolic}/${this.measurement.diastolic}`;
  }

  get bloodPressure(): Readonly<BloodPressure> | undefined {
    return typeof this.measurement === 'number' ? undefined : this.measurement;
  }

  get inTarget(): boolean {
    return this.status === 'OPTIMAL';
  }
}
