import { BiomarkerReading } from '../../src/modules/exams/domain/BiomarkerReading';
import { InvalidExamDataError } from '../../src/modules/exams/domain/errors';
import {
  MedicalExamDocument,
  type ExamFileType,
} from '../../src/modules/exams/domain/MedicalExamDocument';

const triglycerides = (value: number) =>
  BiomarkerReading.create({ code: 'TRIGLYCERIDES', value, unit: 'mg/dL' });
const hba1c = (value: number) => BiomarkerReading.create({ code: 'HBA1C', value, unit: '%' });
const glucose = (value: number) => BiomarkerReading.create({ code: 'GLUCOSE', value, unit: 'mg/dL' });
const creatinine = (value: number) =>
  BiomarkerReading.create({ code: 'CREATININE', value, unit: 'mg/dL' });
const bloodPressure = (value: string) => BiomarkerReading.create({ code: 'BP', value, unit: 'mmHg' });

const data = {
  id: 'exam-1',
  patientId: 'patient-1',
  fileName: 'Laboratorio_Sangre_14nov.pdf',
  fileType: 'PDF' as ExamFileType,
  uploadedAt: new Date('2026-11-14T10:30:00Z'),
  readings: [glucose(90)],
};

describe('MedicalExamDocument', () => {
  it('resume el ejemplo de DOC-09', () => {
    const exam = MedicalExamDocument.create({
      ...data,
      readings: [
        triglycerides(212),
        hba1c(6.1),
        glucose(114),
        bloodPressure('118/76'),
        creatinine(0.9),
      ],
    });
    expect(exam.readings.map(({ code, status }) => [code, status])).toEqual([
      ['TRIGLYCERIDES', 'HIGH'],
      ['HBA1C', 'ATTENTION'],
      ['GLUCOSE', 'ATTENTION'],
      ['BP', 'OPTIMAL'],
      ['CREATININE', 'OPTIMAL'],
    ]);
    expect(exam.status).toBe('HIGH');
    expect(exam.outOfTargetCount).toBe(3);
    expect(exam.biomarkersCount).toBe(5);
  });

  it.each([
    ['OPTIMAL', 0, [glucose(90), hba1c(5)]],
    ['ATTENTION', 1, [glucose(110), hba1c(5)]],
    ['ATTENTION', 1, [hba1c(5), glucose(110)]],
    ['HIGH', 2, [hba1c(7), glucose(110), triglycerides(100)]],
  ])('su estado es el del peor biomarcador: %s', (status, outOfTargetCount, readings) => {
    const exam = MedicalExamDocument.create({ ...data, readings });
    expect(exam).toMatchObject({ status, outOfTargetCount });
  });

  it.each([
    ['sin lecturas', { readings: [] }],
    ['con códigos repetidos', { readings: [glucose(90), hba1c(5), glucose(130)] }],
    ['con nombre vacío', { fileName: '   ' }],
    ['con nombre demasiado largo', { fileName: 'a'.repeat(256) }],
    ['con caracteres de control en el nombre', { fileName: 'examen\u0000.pdf' }],
    ['con tipo de archivo desconocido', { fileType: 'GIF' as ExamFileType }],
    ['con fecha inválida', { uploadedAt: new Date('invalida') }],
  ])('rechaza un examen %s', (_name, override) => {
    expect(() => MedicalExamDocument.create({ ...data, ...override })).toThrow(InvalidExamDataError);
  });

  it('acepta un nombre de 255 caracteres', () => {
    expect(() => MedicalExamDocument.create({ ...data, fileName: 'a'.repeat(255) })).not.toThrow();
  });

  it('no cambia si se modifican los datos con los que se creó', () => {
    const readings = [glucose(90)];
    const uploadedAt = new Date('2026-11-14T10:30:00Z');
    const exam = MedicalExamDocument.create({ ...data, readings, uploadedAt });
    readings.push(hba1c(7));
    uploadedAt.setFullYear(1999);
    expect(exam.biomarkersCount).toBe(1);
    expect(exam.status).toBe('OPTIMAL');
    expect(exam.uploadedAt.toISOString()).toBe('2026-11-14T10:30:00.000Z');
  });

  it('al reconstruirse recalcula el estado e ignora uno guardado', () => {
    const stored = { ...data, readings: [glucose(130)], status: 'OPTIMAL' };
    expect(MedicalExamDocument.restore(stored).status).toBe('HIGH');
  });
});
