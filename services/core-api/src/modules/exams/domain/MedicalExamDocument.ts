import type { BiomarkerReading } from './BiomarkerReading';
import { InvalidExamDataError } from './errors';
import { worstStatus, type HealthStatus } from './healthStatus';

const FILE_TYPES = ['PDF', 'JPG', 'PNG'] as const;
export const MAX_FILE_NAME_LENGTH = 255;

export type ExamFileType = (typeof FILE_TYPES)[number];

interface MedicalExamData {
  id: string;
  patientId: string;
  fileName: string;
  fileType: ExamFileType;
  uploadedAt: Date;
  readings: readonly BiomarkerReading[];
}

function assertValid({ fileName, fileType, uploadedAt, readings }: MedicalExamData): void {
  if (!fileName.trim() || fileName.length > MAX_FILE_NAME_LENGTH || /\p{Cc}/u.test(fileName)) {
    throw new InvalidExamDataError('Nombre de archivo inválido');
  }
  if (!FILE_TYPES.includes(fileType)) {
    throw new InvalidExamDataError('Tipo de archivo inválido');
  }
  if (Number.isNaN(uploadedAt.getTime())) {
    throw new InvalidExamDataError('Fecha de subida inválida');
  }
  if (readings.length === 0) {
    throw new InvalidExamDataError('El examen no tiene lecturas');
  }
  if (new Set(readings.map(({ code }) => code)).size !== readings.length) {
    throw new InvalidExamDataError('El examen repite un biomarcador');
  }
}

// Aggregate Root del examen subido por el paciente
export class MedicalExamDocument {
  readonly id: string;
  readonly patientId: string;
  readonly fileName: string;
  readonly fileType: ExamFileType;
  readonly uploadedAt: Date;
  readonly readings: readonly BiomarkerReading[];

  private constructor(data: MedicalExamData) {
    this.id = data.id;
    this.patientId = data.patientId;
    this.fileName = data.fileName;
    this.fileType = data.fileType;
    this.uploadedAt = new Date(data.uploadedAt);
    this.readings = [...data.readings];
  }

  static create(data: MedicalExamData): MedicalExamDocument {
    assertValid(data);
    return new MedicalExamDocument(data);
  }

  // Reconstruye un examen ya guardado; su estado se recalcula desde las lecturas
  static restore(data: MedicalExamData): MedicalExamDocument {
    return new MedicalExamDocument(data);
  }

  // El del peor biomarcador
  get status(): HealthStatus {
    return worstStatus('OPTIMAL', ...this.readings.map(({ status }) => status));
  }

  get outOfTargetCount(): number {
    return this.readings.filter(({ inTarget }) => !inTarget).length;
  }

  get biomarkersCount(): number {
    return this.readings.length;
  }
}
