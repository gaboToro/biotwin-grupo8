import type { IExamRepository } from '../domain/IExamRepository';
import type { ExamFileType } from '../domain/MedicalExamDocument';
import { presentBiomarkers, type PresentedBiomarker } from './biomarkerPresentation';
import { examNotFound } from './errors';

// Sin fileUrl: el archivo original no se conserva
interface ExamDetail {
  id: string;
  fileName: string;
  fileType: ExamFileType;
  uploadedAt: string;
  biomarkers: PresentedBiomarker[];
}

export class GetExamUseCase {
  constructor(private readonly exams: IExamRepository) {}

  async execute(patientId: string, examId: string): Promise<ExamDetail> {
    const exam = await this.exams.findByIdForPatient(patientId, examId);
    if (!exam) {
      throw examNotFound();
    }
    return {
      id: exam.id,
      fileName: exam.fileName,
      fileType: exam.fileType,
      uploadedAt: exam.uploadedAt.toISOString(),
      biomarkers: presentBiomarkers(exam.readings),
    };
  }
}
