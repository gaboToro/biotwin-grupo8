import type { Email } from './Email';
import type { NationalId } from './NationalId';
import type { PatientAccount } from './PatientAccount';

export interface IPatientRepository {
  // Lanza AccountAlreadyExistsError si el correo o la cédula ya están registrados
  add(account: PatientAccount): Promise<void>;
  // Guarda solo lo que cambió entre ambas versiones; devuelve false si la cuenta ya no existe.
  // Lanza EmailNotAvailableError si el correo nuevo pertenece a otra cuenta
  update(original: PatientAccount, updated: PatientAccount): Promise<boolean>;
  // Borra la cuenta con todos sus datos, o nada; devuelve false si ya no existía
  delete(id: string): Promise<boolean>;
  exists(id: string): Promise<boolean>;
  findById(id: string): Promise<PatientAccount | undefined>;
  findByEmail(email: Email): Promise<PatientAccount | undefined>;
  findByNationalId(nationalId: NationalId): Promise<PatientAccount | undefined>;
}
