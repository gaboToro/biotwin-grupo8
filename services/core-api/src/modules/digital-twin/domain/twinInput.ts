import { todayInEcuador } from '../../../shared/time/activityCalendar';

export type TwinBiomarkerCode = 'GLUCOSE' | 'HBA1C' | 'TRIGLYCERIDES' | 'CREATININE' | 'BP';

export interface TwinReading {
  code: TwinBiomarkerCode;
  value: number | string; // la presión es "118/76"
  unit: string;
  measuredAt: Date;
}

// Pasos por fecha YYYY-MM-DD; los días sin registro no aparecen
export type DailyStepCounts = Readonly<Record<string, number>>;

// Todo lo que sale hacia la IA: solo números anónimos (LOPDP)
export interface TwinInput {
  avgDailySteps: number;
  currentBiomarkers: Array<Pick<TwinReading, 'code' | 'value' | 'unit'>>;
  history: Array<{ year: number; code: TwinBiomarkerCode; value: number | string }>;
}

const yearOf = ({ measuredAt }: TwinReading) => Number(todayInEcuador(measuredAt).slice(0, 4));

function averageSteps(steps: DailyStepCounts): number {
  const counts = Object.values(steps);
  const total = counts.reduce((sum, count) => sum + count, 0);
  return counts.length === 0 ? 0 : Math.round(total / counts.length);
}

// El orden del resultado es fijo: los mismos datos producen siempre la misma huella en la caché
export function buildTwinInput(readings: readonly TwinReading[], steps: DailyStepCounts): TwinInput {
  const newestFirst = [...readings].sort(
    (a, b) => b.measuredAt.getTime() - a.measuredAt.getTime()
  );
  const input: TwinInput = {
    avgDailySteps: averageSteps(steps),
    currentBiomarkers: [],
    history: [],
  };
  for (const code of [...new Set(readings.map((reading) => reading.code))].sort()) {
    const [current, ...previous] = newestFirst.filter((reading) => reading.code === code);
    if (!current) continue;
    input.currentBiomarkers.push({ code, value: current.value, unit: current.unit });

    // Un punto por año, el último: la IA calcula tendencias anuales
    const lastOfYear = new Map<number, TwinReading>();
    for (const reading of previous) {
      const year = yearOf(reading);
      if (year < yearOf(current) && !lastOfYear.has(year)) {
        lastOfYear.set(year, reading);
      }
    }
    for (const [year, { value }] of [...lastOfYear].reverse()) {
      input.history.push({ year, code, value });
    }
  }
  return input;
}
