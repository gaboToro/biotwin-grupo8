import type { IExamRepository } from '../domain/IExamRepository';
import { examNotFound } from './errors';

export class DeleteExamUseCase {
  constructor(private readonly exams: IExamRepository) {}

  async execute(patientId: string, examId: string): Promise<void> {
    if (!(await this.exams.deleteForPatient(patientId, examId))) {
      throw examNotFound();
    }
  }
}
