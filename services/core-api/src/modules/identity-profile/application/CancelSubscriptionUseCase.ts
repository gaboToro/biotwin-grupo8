import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import type { IPatientRepository } from '../domain/IPatientRepository';
import type { PlanTier } from '../domain/PatientAccount';

// Efecto inmediato: sin cobros no hay un periodo pagado que respetar
export class CancelSubscriptionUseCase {
  constructor(private readonly patients: IPatientRepository) {}

  async execute(userId: string): Promise<{ planTier: PlanTier }> {
    const account = await this.patients.findById(userId);
    const downgraded = account?.downgradeToFree();
    if (!account || !downgraded || !(await this.patients.update(account, downgraded))) {
      throw new UnauthenticatedError();
    }
    return { planTier: downgraded.planTier };
  }
}
