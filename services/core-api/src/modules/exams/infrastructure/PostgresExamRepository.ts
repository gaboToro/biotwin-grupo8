import { DatabaseError, type Pool } from 'pg';
import { withTransaction } from '../../../shared/database/withTransaction';
import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import { BiomarkerReading } from '../domain/BiomarkerReading';
import type { BiomarkerCode } from '../domain/biomarkerDefinitions';
import type { IExamRepository } from '../domain/IExamRepository';
import { MedicalExamDocument, type ExamFileType } from '../domain/MedicalExamDocument';

const FOREIGN_KEY_VIOLATION = '23503';
const PATIENT_CONSTRAINT = 'medical_exams_patient_id_fkey';

// Una fila por lectura. pg entrega numeric como texto, para no perder precisión
interface ExamReadingRow {
  id: string;
  patient_id: string;
  file_name: string;
  file_type: ExamFileType;
  uploaded_at: Date;
  code: BiomarkerCode;
  unit: string;
  value: string | null;
  systolic: number | null;
  diastolic: number | null;
}

const SELECT_PATIENT_EXAMS = `
  SELECT e.id, e.patient_id, e.file_name, e.file_type, e.uploaded_at,
         r.code, r.unit, r.value, r.systolic, r.diastolic
  FROM medical_exams e
  JOIN biomarker_readings r ON r.exam_id = e.id
  WHERE e.patient_id = $1`;

export class PostgresExamRepository implements IExamRepository {
  constructor(private readonly pool: Pool) {}

  async add(exam: MedicalExamDocument): Promise<void> {
    try {
      await withTransaction(this.pool, async (client) => {
        await client.query(
          `INSERT INTO medical_exams (id, patient_id, file_name, file_type, uploaded_at)
           VALUES ($1, $2, $3, $4, $5)`,
          [exam.id, exam.patientId, exam.fileName, exam.fileType, exam.uploadedAt]
        );
        for (const { code, unit, value, bloodPressure } of exam.readings) {
          await client.query(
            `INSERT INTO biomarker_readings (exam_id, code, unit, value, systolic, diastolic)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              exam.id,
              code,
              unit,
              bloodPressure ? null : value,
              bloodPressure?.systolic,
              bloodPressure?.diastolic,
            ]
          );
        }
      });
    } catch (error) {
      // El token sigue siendo válido, pero la cuenta fue eliminada
      throw isMissingPatient(error) ? new UnauthenticatedError({ cause: error }) : error;
    }
  }

  async findAllByPatient(patientId: string): Promise<MedicalExamDocument[]> {
    const { rows } = await this.pool.query<ExamReadingRow>(
      `${SELECT_PATIENT_EXAMS} ORDER BY e.uploaded_at DESC, e.id DESC`,
      [patientId]
    );
    return toExams(rows);
  }

  async findByIdForPatient(
    patientId: string,
    examId: string
  ): Promise<MedicalExamDocument | undefined> {
    const { rows } = await this.pool.query<ExamReadingRow>(
      `${SELECT_PATIENT_EXAMS} AND e.id = $2`,
      [patientId, examId]
    );
    return toExams(rows)[0];
  }

  // Las lecturas se borran en cascada
  async deleteForPatient(patientId: string, examId: string): Promise<boolean> {
    const { rowCount } = await this.pool.query(
      'DELETE FROM medical_exams WHERE patient_id = $1 AND id = $2',
      [patientId, examId]
    );
    return rowCount === 1;
  }
}

// Agrupa las lecturas por examen y conserva el orden de la consulta
function toExams(rows: ExamReadingRow[]): MedicalExamDocument[] {
  const rowsByExam = new Map<string, [ExamReadingRow, ...ExamReadingRow[]]>();
  for (const row of rows) {
    const examRows = rowsByExam.get(row.id);
    if (examRows) {
      examRows.push(row);
    } else {
      rowsByExam.set(row.id, [row]);
    }
  }
  return [...rowsByExam.values()].map((examRows) => {
    const [exam] = examRows;
    return MedicalExamDocument.restore({
      id: exam.id,
      patientId: exam.patient_id,
      fileName: exam.file_name,
      fileType: exam.file_type,
      uploadedAt: exam.uploaded_at,
      readings: examRows.map(toReading),
    });
  });
}

function toReading({ code, unit, value, systolic, diastolic }: ExamReadingRow): BiomarkerReading {
  return BiomarkerReading.create({
    code,
    unit,
    value: value === null ? `${systolic}/${diastolic}` : Number(value),
  });
}

function isMissingPatient(error: unknown): boolean {
  return (
    error instanceof DatabaseError &&
    error.code === FOREIGN_KEY_VIOLATION &&
    error.constraint === PATIENT_CONSTRAINT
  );
}
