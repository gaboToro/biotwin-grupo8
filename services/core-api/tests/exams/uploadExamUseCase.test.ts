import { UploadExamUseCase } from '../../src/modules/exams/application/UploadExamUseCase';
import {
  DOC_09_BIOMARKERS,
  InMemoryExamRepository,
  PDF,
  PNG,
  StubBiomarkerExtractor,
} from './fakes';

const NOW = new Date('2026-11-14T10:30:00Z');

function setup() {
  const exams = new InMemoryExamRepository();
  const extractor = new StubBiomarkerExtractor();
  const publish = jest.fn(async () => {
    // El evento solo sale cuando el examen ya está guardado
    expect(exams.exams).toHaveLength(1);
  });
  const useCase = new UploadExamUseCase({
    exams,
    extractor,
    events: { publish },
    now: () => NOW,
    generateId: () => 'exam-1',
  });
  const upload = (content = PDF, fileName = 'Lab.pdf') =>
    useCase.execute({ patientId: 'patient-1', fileName, content });
  return { exams, extractor, publish, upload };
}

describe('UploadExamUseCase', () => {
  it('extrae, clasifica, guarda y publica el evento', async () => {
    const { exams, extractor, publish, upload } = setup();
    await expect(upload()).resolves.toEqual({
      id: 'exam-1',
      fileName: 'Lab.pdf',
      fileType: 'PDF',
      uploadedAt: '2026-11-14T10:30:00.000Z',
      biomarkersCount: 5,
      status: 'HIGH',
    });
    expect(exams.exams[0]).toMatchObject({ id: 'exam-1', patientId: 'patient-1' });
    // La extracción recibe solo el archivo y su tipo: ni nombre ni paciente
    expect(extractor.extract.mock.calls).toEqual([[{ content: PDF, fileType: 'PDF' }]]);
    expect(publish.mock.calls).toEqual([
      [
        {
          type: 'ExamUploadedAndParsed',
          patientId: 'patient-1',
          examId: 'exam-1',
          occurredAt: NOW,
        },
      ],
    ]);
  });

  it('usa el tipo detectado, no la extensión', async () => {
    const { extractor, upload } = setup();
    await expect(upload(PNG, 'foto.pdf')).resolves.toMatchObject({ fileType: 'PNG' });
    expect(extractor.extract).toHaveBeenCalledWith({ content: PNG, fileType: 'PNG' });
  });

  it.each([
    ['FILE_REQUIRED', Buffer.alloc(0)],
    ['UNSUPPORTED_FILE_TYPE', Buffer.from('MZ ejecutable')],
  ])('da %s sin llamar a la extracción', async (code, content) => {
    const { extractor, upload } = setup();
    await expect(upload(content)).rejects.toMatchObject({ code });
    expect(extractor.extract).not.toHaveBeenCalled();
  });

  it.each([
    ['NO_BIOMARKERS_FOUND', []],
    ['EXAM_UNREADABLE', [...DOC_09_BIOMARKERS.slice(1), { code: 'TRIGLYCERIDES', value: 0, unit: 'mg/dL' }]],
    ['EXAM_UNREADABLE', [{ code: 'GLUCOSE', value: 5.5, unit: 'mmol/L' }]],
    ['EXAM_UNREADABLE', [{ code: 'COLESTEROL', value: 180, unit: 'mg/dL' }]],
    ['EXAM_UNREADABLE', [DOC_09_BIOMARKERS[0]!, DOC_09_BIOMARKERS[0]!]],
  ])('da %s sin guardar ni publicar', async (code, biomarkers) => {
    const { exams, extractor, publish, upload } = setup();
    extractor.extract.mockResolvedValue(biomarkers);
    await expect(upload()).rejects.toMatchObject({ kind: 'UNPROCESSABLE', code });
    expect(exams.exams).toHaveLength(0);
    expect(publish).not.toHaveBeenCalled();
  });

  it('no publica el evento si falla el guardado', async () => {
    const { exams, publish, upload } = setup();
    exams.add = () => Promise.reject(new Error('sin conexión'));
    await expect(upload()).rejects.toThrow('sin conexión');
    expect(publish).not.toHaveBeenCalled();
  });
});
