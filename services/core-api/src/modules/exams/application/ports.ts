import type { ExamFileType } from '../domain/MedicalExamDocument';

// Solo el archivo y su tipo: la extracción nunca recibe el nombre ni datos del paciente
export interface ExamFile {
  content: Buffer;
  fileType: ExamFileType;
}

// Lectura sin verificar: el dominio comprueba código, valor y unidad
export interface ExtractedBiomarker {
  code: string;
  value: number | string;
  unit: string;
}

export interface BiomarkerExtractor {
  extract(file: ExamFile): Promise<ExtractedBiomarker[]>;
}
