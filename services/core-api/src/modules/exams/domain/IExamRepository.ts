import type { MedicalExamDocument } from './MedicalExamDocument';

export interface IExamRepository {
  // Guarda el examen con todas sus lecturas, o nada
  add(exam: MedicalExamDocument): Promise<void>;
}
