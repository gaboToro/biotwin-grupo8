import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import type { IPatientRepository } from '../domain/IPatientRepository';
import type { PlanTier } from '../domain/PatientAccount';

export class UpgradeSubscriptionUseCase {
  constructor(private readonly patients: IPatientRepository) {}

  async execute(userId: string): Promise<{ planTier: PlanTier }> {
    const account = await this.patients.findById(userId);
    const upgraded = account?.upgradeToPlus();
    if (!account || !upgraded || !(await this.patients.update(account, upgraded))) {
      throw new UnauthenticatedError();
    }
    return { planTier: upgraded.planTier };
  }
}
