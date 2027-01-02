import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import type { IPatientRepository } from '../domain/IPatientRepository';
import type { PatientCaches } from './ports';

interface Dependencies {
  patients: IPatientRepository;
  caches: PatientCaches;
}

// Borrado definitivo de la cuenta y de todos sus datos de salud (LOPDP)
export class DeleteAccountUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute(userId: string): Promise<{ deleted: true }> {
    // false si otra solicitud simultánea ya la eliminó
    if (!(await this.deps.patients.delete(userId))) {
      throw new UnauthenticatedError();
    }
    // Solo después de confirmar el borrado. Si Redis falla, lo que quede vence en 24 horas
    // como máximo y nadie puede leerlo: el token ya no sirve
    await this.deps.caches.clear(userId);
    return { deleted: true };
  }
}
