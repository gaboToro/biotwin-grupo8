import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import type { IBodyMetricsRepository } from '../domain/IBodyMetricsRepository';
import type { IPatientRepository } from '../domain/IPatientRepository';
import type { PlanTier } from '../domain/PatientAccount';

// Respuesta de GET /profile/me (DOC-09)
export interface Profile {
  user: { fullName: string; email: string; planTier: PlanTier };
  metrics: {
    measuredAt: string;
    weightKg: number;
    weightDeltaKg: number;
    bodyFatPct: number;
    muscleMassPct: number;
    bmi: number;
  } | null;
  sensorsEnabled: true;
}

interface Dependencies {
  patients: IPatientRepository;
  bodyMetrics: IBodyMetricsRepository;
}

export class GetProfileUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute(userId: string): Promise<Profile> {
    const [account, [latest, previous]] = await Promise.all([
      this.deps.patients.findById(userId),
      this.deps.bodyMetrics.findRecent(userId, 2),
    ]);
    if (!account) {
      throw new UnauthenticatedError();
    }
    return {
      user: {
        fullName: account.fullName.value,
        email: account.email.value,
        planTier: account.planTier,
      },
      // Sin medidas se devuelve null: nunca datos de salud inventados
      metrics: latest
        ? {
            measuredAt: latest.measuredOn,
            weightKg: latest.weightKg,
            weightDeltaKg: latest.weightDeltaFrom(previous),
            bodyFatPct: latest.bodyFatPct,
            muscleMassPct: latest.muscleMassPct,
            bmi: latest.bmi,
          }
        : null,
      // Lo exige DOC-09; el permiso real se gestiona en el teléfono
      sensorsEnabled: true,
    };
  }
}
