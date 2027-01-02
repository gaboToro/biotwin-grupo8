import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import { addDays, todayInEcuador } from '../../../shared/time/activityCalendar';
import type { BodyZoneSummary, TwinZones } from '../domain/bodyZones';
import { buildTwinInput, type TwinInput } from '../domain/twinInput';
import { selectVisibleZones } from '../domain/visibleZones';
import type {
  PatientAccounts,
  PatientDailySteps,
  PatientReadings,
  TwinCache,
  TwinEvaluator,
} from './ports';

const STEPS_DAYS = 7;

const labelDate = new Intl.DateTimeFormat('es-EC', {
  timeZone: 'America/Guayaquil',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

interface Dependencies {
  readings: PatientReadings;
  dailySteps: PatientDailySteps;
  evaluator: TwinEvaluator;
  cache: TwinCache;
  accounts: PatientAccounts;
  now: () => Date;
}

// Respuesta de GET /twin/summary (DOC-09)
interface TwinSummary {
  lastUpdated: string | null;
  clinicSourceLabel: string;
  zones: BodyZoneSummary[];
}

export class GetTwinSummaryUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute(patientId: string): Promise<TwinSummary> {
    const today = todayInEcuador(this.deps.now());
    const [readings, steps] = await Promise.all([
      this.deps.readings.findAll(patientId),
      // Sin hoy: un día a medias bajaría el promedio
      this.deps.dailySteps.find(patientId, addDays(today, -STEPS_DAYS), addDays(today, -1)),
    ]);
    const hasSteps = Object.keys(steps).length > 0;
    const source = describeSource(readings.map(({ measuredAt }) => measuredAt));
    if (readings.length === 0 && !hasSteps) {
      return { ...source, zones: [] };
    }

    const input = buildTwinInput(readings, steps);
    const zones = await this.evaluate(patientId, input);
    const codes = input.currentBiomarkers.map(({ code }) => code);
    return { ...source, zones: selectVisibleZones(zones, { codes, hasSteps }) };
  }

  // Se guardan las 4 zonas: cuáles se muestran se decide en cada consulta
  private async evaluate(patientId: string, input: TwinInput): Promise<TwinZones> {
    const cached = await this.deps.cache.get(patientId, input);
    if (cached) {
      return cached;
    }
    const zones = await this.deps.evaluator.evaluate(input);
    // La evaluación puede tardar: si la cuenta se eliminó mientras tanto, no se guarda nada
    await this.assertAccountExists(patientId);
    await this.deps.cache.set(patientId, input, zones);
    // Cubre un borrado ocurrido entre la comprobación y el guardado
    await this.assertAccountExists(patientId).catch(async (error: unknown) => {
      await this.deps.cache.delete(patientId);
      throw error;
    });
    return zones;
  }

  private async assertAccountExists(patientId: string): Promise<void> {
    if (!(await this.deps.accounts.exists(patientId))) {
      throw new UnauthenticatedError();
    }
  }
}

function describeSource(uploadDates: Date[]): Omit<TwinSummary, 'zones'> {
  if (uploadDates.length === 0) {
    return {
      lastUpdated: null,
      clinicSourceLabel: 'Sube tu primer examen para conocer tu gemelo digital',
    };
  }
  const latest = new Date(Math.max(...uploadDates.map((date) => date.getTime())));
  return {
    lastUpdated: todayInEcuador(latest),
    clinicSourceLabel: `Datos de tu examen del ${labelDate.format(latest)}`,
  };
}
