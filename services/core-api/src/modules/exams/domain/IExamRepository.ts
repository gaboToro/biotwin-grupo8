import type { MedicalExamDocument } from './MedicalExamDocument';

// Toda lectura o eliminación exige el paciente: ningún método busca un examen solo por su id
export interface IExamRepository {
  // Guarda el examen con todas sus lecturas, o nada
  add(exam: MedicalExamDocument): Promise<void>;
  // Del más reciente al más antiguo
  findAllByPatient(patientId: string): Promise<MedicalExamDocument[]>;
  findByIdForPatient(patientId: string, examId: string): Promise<MedicalExamDocument | undefined>;
  // false si el paciente no tiene ese examen
  deleteForPatient(patientId: string, examId: string): Promise<boolean>;
}
