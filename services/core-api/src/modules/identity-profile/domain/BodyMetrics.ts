import { ValidationError } from './errors';

interface BodyMetricsData {
  measuredOn: string; // YYYY-MM-DD
  weightKg: number;
  bodyFatPct: number;
  muscleMassPct: number;
  bmi: number;
}

const MAX_WEIGHT_KG = 500;
const MAX_BMI = 150;

const roundToTenth = (value: number) => Math.round(value * 10) / 10;
const isPercentage = (value: number) => value >= 0 && value <= 100;

function isCalendarDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isCoherent({ measuredOn, weightKg, bodyFatPct, muscleMassPct, bmi }: BodyMetricsData) {
  return (
    isCalendarDate(measuredOn) &&
    weightKg > 0 &&
    weightKg <= MAX_WEIGHT_KG &&
    isPercentage(bodyFatPct) &&
    isPercentage(muscleMassPct) &&
    isPercentage(roundToTenth(bodyFatPct + muscleMassPct)) &&
    bmi > 0 &&
    bmi <= MAX_BMI
  );
}

// Medidas corporales de un día. Los rangos coinciden con los CHECK de body_metrics
export class BodyMetrics {
  readonly measuredOn: string;
  readonly weightKg: number;
  readonly bodyFatPct: number;
  readonly muscleMassPct: number;
  // Se registra como dato: no se guarda la estatura para calcularlo
  readonly bmi: number;

  private constructor(data: BodyMetricsData) {
    this.measuredOn = data.measuredOn;
    this.weightKg = data.weightKg;
    this.bodyFatPct = data.bodyFatPct;
    this.muscleMassPct = data.muscleMassPct;
    this.bmi = data.bmi;
  }

  static create(data: BodyMetricsData): BodyMetrics {
    if (!isCoherent(data)) {
      throw new ValidationError('Las medidas corporales no son válidas.');
    }
    return new BodyMetrics(data);
  }

  weightDeltaFrom(previous: BodyMetrics | undefined): number {
    return previous ? roundToTenth(this.weightKg - previous.weightKg) : 0;
  }
}
