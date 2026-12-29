import type { Email } from './Email';
import type { NationalId } from './NationalId';
import type { PatientAccount } from './PatientAccount';

export interface IPatientRepository {
  // Lanza AccountAlreadyExistsError si el correo o la cédula ya están registrados
  add(account: PatientAccount): Promise<void>;
  findByEmail(email: Email): Promise<PatientAccount | undefined>;
  findByNationalId(nationalId: NationalId): Promise<PatientAccount | undefined>;
}
