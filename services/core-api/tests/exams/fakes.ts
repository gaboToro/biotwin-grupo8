import type {
  BiomarkerExtractor,
  ExtractedBiomarker,
} from '../../src/modules/exams/application/ports';
import { BiomarkerReading } from '../../src/modules/exams/domain/BiomarkerReading';
import type { BiomarkerCode } from '../../src/modules/exams/domain/biomarkerDefinitions';
import type { IExamRepository } from '../../src/modules/exams/domain/IExamRepository';
import type { MedicalExamDocument } from '../../src/modules/exams/domain/MedicalExamDocument';

export const PDF = Buffer.from('%PDF-1.4\ncontenido de prueba');
export const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
export const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

// Ejemplo de DOC-09
export const DOC_09_BIOMARKERS: ExtractedBiomarker[] = [
  { code: 'TRIGLYCERIDES', value: 212, unit: 'mg/dL' },
  { code: 'HBA1C', value: 6.1, unit: '%' },
  { code: 'GLUCOSE', value: 114, unit: 'mg/dL' },
  { code: 'BP', value: '118/76', unit: 'mmHg' },
  { code: 'CREATININE', value: 0.9, unit: 'mg/dL' },
];

export const buildReadings = (biomarkers = DOC_09_BIOMARKERS) =>
  biomarkers.map(({ code, value, unit }) =>
    BiomarkerReading.create({ code: code as BiomarkerCode, value, unit })
  );

export class InMemoryExamRepository implements IExamRepository {
  exams: MedicalExamDocument[] = [];

  async add(exam: MedicalExamDocument): Promise<void> {
    this.exams.push(exam);
  }

  async findAllByPatient(patientId: string): Promise<MedicalExamDocument[]> {
    return this.exams
      .filter((exam) => exam.patientId === patientId)
      .sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
  }

  async findByIdForPatient(
    patientId: string,
    examId: string
  ): Promise<MedicalExamDocument | undefined> {
    return this.exams.find((exam) => exam.patientId === patientId && exam.id === examId);
  }

  async deleteForPatient(patientId: string, examId: string): Promise<boolean> {
    const exam = await this.findByIdForPatient(patientId, examId);
    this.exams = this.exams.filter((other) => other !== exam);
    return exam !== undefined;
  }
}

export class StubBiomarkerExtractor implements BiomarkerExtractor {
  readonly extract = jest.fn<
    ReturnType<BiomarkerExtractor['extract']>,
    Parameters<BiomarkerExtractor['extract']>
  >(async () => DOC_09_BIOMARKERS);
}
