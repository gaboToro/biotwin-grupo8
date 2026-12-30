import type { IExamRepository } from '../domain/IExamRepository';
import type { ExamFileType } from '../domain/MedicalExamDocument';

interface ExamListItem {
  id: string;
  fileName: string;
  fileType: ExamFileType;
  uploadedAt: string;
  outOfTargetCount: number;
}

export class ListExamsUseCase {
  constructor(private readonly exams: IExamRepository) {}

  async execute(patientId: string): Promise<ExamListItem[]> {
    const exams = await this.exams.findAllByPatient(patientId);
    return exams.map(({ id, fileName, fileType, uploadedAt, outOfTargetCount }) => ({
      id,
      fileName,
      fileType,
      uploadedAt: uploadedAt.toISOString(),
      outOfTargetCount,
    }));
  }
}
