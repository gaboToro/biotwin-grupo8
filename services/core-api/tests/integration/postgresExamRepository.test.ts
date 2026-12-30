import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { MedicalExamDocument } from '../../src/modules/exams/domain/MedicalExamDocument';
import { PostgresExamRepository } from '../../src/modules/exams/infrastructure/PostgresExamRepository';
import { createPool } from '../../src/shared/database/pool';
import { buildReadings } from '../exams/fakes';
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
    patientId = await addPatient('1724589103', 'maria@salud.ec');
  });
  afterAll(() => pool.end());

  async function addPatient(nationalId: string, email: string): Promise<string> {
    const id = randomUUID();
    await pool.query(
      `INSERT INTO patients (id, full_name, national_id, email, password_hash)
       VALUES ($1, 'María Castro', $2, $3, 'hash')`,
      [id, nationalId, email]
    );
    return id;
  }

  const buildExam = (
    owner = patientId,
    overrides: Partial<Parameters<typeof MedicalExamDocument.create>[0]> = {}
  ) =>
    MedicalExamDocument.create({
      id: randomUUID(),
      patientId: owner,
      fileName: 'Exámen_Ñandú.pdf',
      fileType: 'PDF',
      uploadedAt: new Date('2026-11-14T10:30:00.123Z'),
      readings: buildReadings(),
      ...overrides,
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

  it('reconstruye el examen completo, con decimales y presión', async () => {
    const readings = buildReadings([
      { code: 'HBA1C', value: 5.69, unit: '%' },
      { code: 'CREATININE', value: 0.59, unit: 'mg/dL' },
      { code: 'BP', value: '140/85', unit: 'mmHg' },
    ]);
    const exam = buildExam(patientId, { readings });
    await repository.add(exam);
    const found = await repository.findByIdForPatient(patientId, exam.id);
    expect(found).toMatchObject({
      id: exam.id,
      patientId,
      fileName: 'Exámen_Ñandú.pdf',
      fileType: 'PDF',
      uploadedAt: new Date('2026-11-14T10:30:00.123Z'),
      status: 'HIGH',
      outOfTargetCount: 2,
    });
    const values = found!.readings.map(({ code, value, status }) => [code, value, status]);
    expect(values).toHaveLength(3);
    expect(values).toEqual(
      expect.arrayContaining([
        ['HBA1C', 5.69, 'OPTIMAL'],
        ['CREATININE', 0.59, 'ATTENTION'],
        ['BP', '140/85', 'HIGH'],
      ])
    );
  });

  it('lista del más reciente al más antiguo, por id si coincide la fecha, en una consulta', async () => {
    const at = (iso: string, id = randomUUID()) =>
      buildExam(patientId, { id, uploadedAt: new Date(iso) });
    const old = at('2026-10-10T08:45:00Z');
    const low = at('2026-11-14T10:30:00Z', '11111111-1111-4111-8111-111111111111');
    const high = at('2026-11-14T10:30:00Z', '99999999-9999-4999-8999-999999999999');
    const recent = at('2026-12-01T00:00:00Z');
    for (const exam of [low, recent, old, high]) {
      await repository.add(exam);
    }
    const query = jest.spyOn(pool, 'query');
    const found = await repository.findAllByPatient(patientId);
    expect(query).toHaveBeenCalledTimes(1);
    query.mockRestore();
    expect(found.map(({ id }) => id)).toEqual([recent.id, high.id, low.id, old.id]);
    expect(found.map((exam) => [exam.outOfTargetCount, exam.biomarkersCount])).toEqual(
      Array(4).fill([3, 5])
    );
  });

  it('elimina el examen con sus lecturas, sin tocar los demás', async () => {
    const exam = buildExam();
    const kept = buildExam();
    await repository.add(exam);
    await repository.add(kept);
    await expect(repository.deleteForPatient(patientId, exam.id)).resolves.toBe(true);
    await expect(repository.deleteForPatient(patientId, exam.id)).resolves.toBe(false);
    await expect(repository.findByIdForPatient(patientId, exam.id)).resolves.toBeUndefined();
    expect((await repository.findAllByPatient(patientId)).map(({ id }) => id)).toEqual([kept.id]);
    expect(await count('biomarker_readings')).toBe(5);
  });

  it('solo una de varias eliminaciones simultáneas tiene efecto', async () => {
    const exam = buildExam();
    await repository.add(exam);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => repository.deleteForPatient(patientId, exam.id))
    );
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it('un paciente no ve ni elimina los exámenes de otro', async () => {
    const otherId = await addPatient('0912345675', 'ana@salud.ec');
    const mine = buildExam();
    const theirs = buildExam(otherId);
    await repository.add(mine);
    await repository.add(theirs);

    expect((await repository.findAllByPatient(patientId)).map(({ id }) => id)).toEqual([mine.id]);
    expect((await repository.findAllByPatient(otherId)).map(({ id }) => id)).toEqual([theirs.id]);
    await expect(repository.findByIdForPatient(patientId, theirs.id)).resolves.toBeUndefined();
    await expect(repository.deleteForPatient(patientId, theirs.id)).resolves.toBe(false);
    await expect(repository.findByIdForPatient(otherId, theirs.id)).resolves.toMatchObject({
      id: theirs.id,
      biomarkersCount: 5,
    });
  });
});
