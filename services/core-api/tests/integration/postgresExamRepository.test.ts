import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { BiomarkerReading } from '../../src/modules/exams/domain/BiomarkerReading';
import type { BiomarkerCode } from '../../src/modules/exams/domain/biomarkerDefinitions';
import { MedicalExamDocument } from '../../src/modules/exams/domain/MedicalExamDocument';
import { PostgresExamRepository } from '../../src/modules/exams/infrastructure/PostgresExamRepository';
import { createPool } from '../../src/shared/database/pool';
import { DOC_09_BIOMARKERS } from '../exams/fakes';
import { getTestDatabaseUrl } from './testDatabase';

describe('PostgresExamRepository', () => {
  let pool: Pool;
  let repository: PostgresExamRepository;
  let patientId: string;

  beforeAll(() => {
    pool = createPool(getTestDatabaseUrl());
    repository = new PostgresExamRepository(pool);
  });
  beforeEach(async () => {
    await pool.query('TRUNCATE patients CASCADE');
    patientId = randomUUID();
    await pool.query(
      `INSERT INTO patients (id, full_name, national_id, email, password_hash)
       VALUES ($1, 'María Castro', '1724589103', 'maria@salud.ec', 'hash')`,
      [patientId]
    );
  });
  afterAll(() => pool.end());

  const buildExam = (owner = patientId) =>
    MedicalExamDocument.create({
      id: randomUUID(),
      patientId: owner,
      fileName: 'Exámen_Ñandú.pdf',
      fileType: 'PDF',
      uploadedAt: new Date('2026-11-14T10:30:00.123Z'),
      readings: DOC_09_BIOMARKERS.map(({ code, value, unit }) =>
        BiomarkerReading.create({ code: code as BiomarkerCode, value, unit })
      ),
    });
  const count = async (table: 'medical_exams' | 'biomarker_readings') =>
    (await pool.query(`SELECT 1 FROM ${table}`)).rowCount;

  it('guarda el examen y sus lecturas, con la presión en dos columnas', async () => {
    const exam = buildExam();
    await repository.add(exam);
    expect((await pool.query('SELECT * FROM medical_exams')).rows).toEqual([
      {
        id: exam.id,
        patient_id: patientId,
        file_name: 'Exámen_Ñandú.pdf',
        file_type: 'PDF',
        uploaded_at: new Date('2026-11-14T10:30:00.123Z'),
      },
    ]);
    const { rows } = await pool.query(
      'SELECT code, unit, value, systolic, diastolic FROM biomarker_readings ORDER BY code'
    );
    expect(rows).toEqual([
      { code: 'BP', unit: 'mmHg', value: null, systolic: 118, diastolic: 76 },
      { code: 'CREATININE', unit: 'mg/dL', value: '0.9', systolic: null, diastolic: null },
      { code: 'GLUCOSE', unit: 'mg/dL', value: '114', systolic: null, diastolic: null },
      { code: 'HBA1C', unit: '%', value: '6.1', systolic: null, diastolic: null },
      { code: 'TRIGLYCERIDES', unit: 'mg/dL', value: '212', systolic: null, diastolic: null },
    ]);
  });

  it('no deja el examen si falla una lectura', async () => {
    const exam = buildExam();
    const invalid = { code: 'GLUCOSE', unit: 'mg/dL', value: -1, bloodPressure: undefined };
    const broken = Object.create(exam, {
      readings: { value: [exam.readings[0], invalid] },
    }) as MedicalExamDocument;
    await expect(repository.add(broken)).rejects.toMatchObject({ code: '23514' });
    expect(await count('medical_exams')).toBe(0);
    expect(await count('biomarker_readings')).toBe(0);
  });

  it('da error de sesión si la cuenta ya no existe', async () => {
    await expect(repository.add(buildExam(randomUUID()))).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });
    expect(await count('medical_exams')).toBe(0);
  });

  it('borra exámenes y lecturas junto con el paciente', async () => {
    await repository.add(buildExam());
    await pool.query('DELETE FROM patients');
    expect(await count('medical_exams')).toBe(0);
    expect(await count('biomarker_readings')).toBe(0);
  });

  it.each([
    ['presión en la columna de valor', "'BP', 118, NULL, NULL"],
    ['presión sin diastólica', "'BP', NULL, 118, NULL"],
    ['presión invertida', "'BP', NULL, 76, 118"],
    ['glucosa en columnas de presión', "'GLUCOSE', NULL, 118, 76"],
    ['glucosa sin valor', "'GLUCOSE', NULL, NULL, NULL"],
  ])('la base rechaza %s', async (_name, values) => {
    const exam = buildExam();
    await repository.add(exam);
    await pool.query('DELETE FROM biomarker_readings');
    await expect(
      pool.query(
        `INSERT INTO biomarker_readings (exam_id, code, value, systolic, diastolic, unit)
         VALUES ($1, ${values}, 'u')`,
        [exam.id]
      )
    ).rejects.toMatchObject({ code: '23514' });
  });
});
