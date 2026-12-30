import { DatabaseError, type Pool } from 'pg';
import { withTransaction } from '../../../shared/database/withTransaction';
import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import type { IExamRepository } from '../domain/IExamRepository';
import type { MedicalExamDocument } from '../domain/MedicalExamDocument';

const FOREIGN_KEY_VIOLATION = '23503';
const PATIENT_CONSTRAINT = 'medical_exams_patient_id_fkey';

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
}

function isMissingPatient(error: unknown): boolean {
  return (
    error instanceof DatabaseError &&
    error.code === FOREIGN_KEY_VIOLATION &&
    error.constraint === PATIENT_CONSTRAINT
  );
}
