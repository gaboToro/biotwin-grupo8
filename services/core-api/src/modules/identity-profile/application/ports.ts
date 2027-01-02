export interface PasswordHasher {
  hash(password: string): Promise<string>;
  // Sin hash (cuenta inexistente) hace el mismo trabajo y devuelve false
  verify(password: string, hash: string | undefined): Promise<boolean>;
}

export interface TokenIssuer {
  issue(userId: string): string;
}

// Datos temporales que otros módulos guardan del paciente
export interface PatientCaches {
  // Nunca falla: la cuenta ya está eliminada
  clear(patientId: string): Promise<void>;
}
