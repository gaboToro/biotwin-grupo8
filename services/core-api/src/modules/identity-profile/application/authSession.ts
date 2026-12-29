import type { PatientAccount, PlanTier } from '../domain/PatientAccount';
import type { TokenIssuer } from './ports';

// Respuesta de registro y login (DOC-09): sin cédula ni hash
export interface AuthSession {
  token: string;
  user: { id: string; fullName: string; email: string; planTier: PlanTier };
}

export function createAuthSession(account: PatientAccount, tokenIssuer: TokenIssuer): AuthSession {
  return {
    token: tokenIssuer.issue(account.id),
    user: {
      id: account.id,
      fullName: account.fullName.value,
      email: account.email.value,
      planTier: account.planTier,
    },
  };
}
