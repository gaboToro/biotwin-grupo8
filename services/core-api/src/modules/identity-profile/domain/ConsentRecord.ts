import { ValidationError } from './errors';

export const CURRENT_POLICY_VERSION = '1.0';

// Aceptación de la política de datos de salud (LOPDP)
export class ConsentRecord {
  private constructor(
    readonly policyVersion: string,
    readonly acceptedAt: Date
  ) {}

  static accept(accepted: boolean, acceptedAt: Date): ConsentRecord {
    if (accepted !== true) {
      throw new ValidationError('Debes aceptar el consentimiento LOPDP para continuar.');
    }
    return new ConsentRecord(CURRENT_POLICY_VERSION, acceptedAt);
  }

  static restore(policyVersion: string, acceptedAt: Date): ConsentRecord {
    return new ConsentRecord(policyVersion, acceptedAt);
  }
}
