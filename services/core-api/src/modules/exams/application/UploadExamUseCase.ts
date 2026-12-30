import { BiomarkerReading } from '../domain/BiomarkerReading';
import type { BiomarkerCode } from '../domain/biomarkerDefinitions';
import { InvalidExamDataError } from '../domain/errors';
import type { HealthStatus } from '../domain/healthStatus';
import type { IExamRepository } from '../domain/IExamRepository';
import { MedicalExamDocument, type ExamFileType } from '../domain/MedicalExamDocument';
import { detectFileType } from './detectFileType';
import { examUnreadable, fileRequired, noBiomarkersFound, unsupportedFileType } from './errors';
import type { ExamUploadedAndParsedEvent } from './ExamUploadedAndParsedEvent';
import type { BiomarkerExtractor, ExtractedBiomarker } from './ports';
import { sanitizeFileName } from './sanitizeFileName';

interface Dependencies {
  exams: IExamRepository;
  extractor: BiomarkerExtractor;
  events: { publish(event: ExamUploadedAndParsedEvent): Promise<void> };
  now: () => Date;
  generateId: () => string;
}

interface UploadExamInput {
  patientId: string;
  fileName: string;
  content: Buffer;
}

interface UploadedExam {
  id: string;
  fileName: string;
  fileType: ExamFileType;
  uploadedAt: string;
  biomarkersCount: number;
  status: HealthStatus;
}

export class UploadExamUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute({ patientId, fileName, content }: UploadExamInput): Promise<UploadedExam> {
    if (content.length === 0) {
      throw fileRequired();
    }
    const fileType = detectFileType(content);
    if (!fileType) {
      throw unsupportedFileType();
    }

    const biomarkers = await this.deps.extractor.extract({ content, fileType });
    if (biomarkers.length === 0) {
      throw noBiomarkersFound();
    }

    const exam = buildExam(biomarkers, {
      id: this.deps.generateId(),
      patientId,
      fileName: sanitizeFileName(fileName, fileType),
      fileType,
      uploadedAt: this.deps.now(),
    });
    await this.deps.exams.add(exam);
    await this.deps.events.publish({
      type: 'ExamUploadedAndParsed',
      patientId,
      examId: exam.id,
      occurredAt: this.deps.now(),
    });

    return {
      id: exam.id,
      fileName: exam.fileName,
      fileType: exam.fileType,
      uploadedAt: exam.uploadedAt.toISOString(),
      biomarkersCount: exam.biomarkersCount,
      status: exam.status,
    };
  }
}

type ExamData = Omit<Parameters<typeof MedicalExamDocument.create>[0], 'readings'>;

// Una sola lectura inválida rechaza el examen: un resultado parcial podría ocultar un valor alto
function buildExam(biomarkers: ExtractedBiomarker[], data: ExamData): MedicalExamDocument {
  try {
    const readings = biomarkers.map(({ code, value, unit }) =>
      // BiomarkerReading rechaza los códigos que no conoce
      BiomarkerReading.create({ code: code as BiomarkerCode, value, unit })
    );
    return MedicalExamDocument.create({ ...data, readings });
  } catch (error) {
    throw error instanceof InvalidExamDataError ? examUnreadable({ cause: error }) : error;
  }
}
