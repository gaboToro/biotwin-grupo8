import { ConsentRecord } from './ConsentRecord';
import type { Email } from './Email';
import { ValidationError } from './errors';
import type { FullName } from './FullName';
import type { NationalId } from './NationalId';

export type PlanTier = 'FREE' | 'PLUS';

interface PatientAccountData {
  id: string;
  fullName: FullName;
  nationalId: NationalId;
  email: Email;
  passwordHash: string;
  planTier: PlanTier;
  consent: ConsentRecord;
}

// Aggregate Root de la identidad del paciente
export class PatientAccount {
  readonly id: string;
  readonly fullName: FullName;
  readonly nationalId: NationalId;
  readonly email: Email;
  readonly passwordHash: string;
  readonly planTier: PlanTier;
  readonly consent: ConsentRecord;

  private constructor(data: PatientAccountData) {
    this.id = data.id;
    this.fullName = data.fullName;
    this.nationalId = data.nationalId;
    this.email = data.email;
    this.passwordHash = data.passwordHash;
    this.planTier = data.planTier;
    this.consent = data.consent;
  }

  static register(data: Omit<PatientAccountData, 'planTier'>): PatientAccount {
    if (!(data.consent instanceof ConsentRecord)) {
      throw new ValidationError('Debes aceptar el consentimiento LOPDP para continuar.');
    }
    return new PatientAccount({ ...data, planTier: 'FREE' });
  }

  // Reconstruye una cuenta ya guardada
  static restore(data: PatientAccountData): PatientAccount {
    return new PatientAccount(data);
  }

  changeFullName(fullName: FullName): PatientAccount {
    return new PatientAccount({ ...this, fullName });
  }

  changeEmail(email: Email): PatientAccount {
    return new PatientAccount({ ...this, email });
  }

  changePasswordHash(passwordHash: string): PatientAccount {
    return new PatientAccount({ ...this, passwordHash });
  }

  upgradeToPlus(): PatientAccount {
    return new PatientAccount({ ...this, planTier: 'PLUS' });
  }

  downgradeToFree(): PatientAccount {
    return new PatientAccount({ ...this, planTier: 'FREE' });
  }
}
