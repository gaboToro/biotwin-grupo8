import { Router } from 'express';
import request from 'supertest';
import { createApiRouter } from '../../src/apiRouter';
import { examAnalysisUnavailable, examUnreadable } from '../../src/modules/exams/application/errors';
import { UploadExamUseCase } from '../../src/modules/exams/application/UploadExamUseCase';
import { createExamsRouter } from '../../src/modules/exams/infrastructure/examsRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { createRequireAuth } from '../../src/shared/auth/requireAuth';
import { UnauthenticatedError } from '../../src/shared/errors/UnauthenticatedError';
import { buildTestApp } from '../testApp';
import { InMemoryExamRepository, PDF, StubBiomarkerExtractor } from './fakes';

const FIVE_MB = 5 * 1024 * 1024;
const PATIENT_ID = '3f0c1a52-6f0e-4a53-9d53-0d9a0f3c8b11';
const errorBody = (code: string) => ({ code, message: expect.any(String) });
const pdfOfSize = (size: number) => Buffer.concat([PDF, Buffer.alloc(size - PDF.length)]);

function setup() {
  const tokens = new JwtService({
    secret: 'clave-de-prueba-con-mas-de-32-caracteres',
    expiresIn: '7d',
  });
  const exams = new InMemoryExamRepository();
  const extractor = new StubBiomarkerExtractor();
  const uploadExam = new UploadExamUseCase({
    exams,
    extractor,
    events: { publish: async () => undefined },
    now: () => new Date('2026-11-14T10:30:00Z'),
    generateId: () => 'exam-1',
  });
  const app = buildTestApp({
    apiRouter: createApiRouter({
      authRouter: Router(),
      requireAuth: createRequireAuth(tokens),
      protectedRouters: { '/exams': createExamsRouter({ uploadExam, maxUploadSizeMb: 5 }) },
    }),
  });
  const post = () =>
    request(app)
      .post('/api/exams/upload')
      .set('Authorization', `Bearer ${tokens.issue(PATIENT_ID)}`);
  return { app, exams, extractor, post };
}

describe('POST /api/exams/upload', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('devuelve 201 con el contrato exacto y conserva tildes y eñes', async () => {
    const { exams, post } = setup();
    const response = await post().attach('file', PDF, 'Exámen_Ñandú_14nov.pdf');
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 'exam-1',
      fileName: 'Exámen_Ñandú_14nov.pdf',
      fileType: 'PDF',
      uploadedAt: '2026-11-14T10:30:00.000Z',
      biomarkersCount: 5,
      status: 'HIGH',
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(exams.exams[0]?.patientId).toBe(PATIENT_ID);
  });

  it('entiende el nombre que envía React Native (filename*)', async () => {
    const encoded = encodeURIComponent('Exámen_Ñandú.pdf');
    const body = Buffer.concat([
      Buffer.from(
        `--X\r\nContent-Disposition: form-data; name="file"; filename="${encoded}"; ` +
          `filename*=utf-8''${encoded}\r\nContent-Type: application/pdf\r\n\r\n`
      ),
      PDF,
      Buffer.from('\r\n--X--\r\n'),
    ]);
    const response = await setup()
      .post()
      .set('Content-Type', 'multipart/form-data; boundary=X')
      .send(body);
    expect(response.body.fileName).toBe('Exámen_Ñandú.pdf');
  });

  it('acepta 5 MB exactos y rechaza un byte más', async () => {
    const { extractor, post } = setup();
    expect((await post().attach('file', pdfOfSize(FIVE_MB), 'a.pdf')).status).toBe(201);

    const response = await post().attach('file', pdfOfSize(FIVE_MB + 1), 'a.pdf');
    expect(response.status).toBe(413);
    expect(response.body).toEqual(errorBody('FILE_TOO_LARGE'));
    expect(extractor.extract).toHaveBeenCalledTimes(1);
  });

  it('rechaza un ejecutable renombrado a .pdf y declarado como PDF', async () => {
    const response = await setup()
      .post()
      .attach('file', Buffer.from('MZ\x90 ejecutable'), {
        filename: 'examen.pdf',
        contentType: 'application/pdf',
      });
    expect(response.status).toBe(415);
    expect(response.body).toEqual(errorBody('UNSUPPORTED_FILE_TYPE'));
  });

  it('devuelve 400 si falta el archivo o el formulario es inválido', async () => {
    const { exams, post } = setup();
    const multipart = 'multipart/form-data; boundary=X';
    const responses = [
      await post(),
      await post().send({ file: 'texto' }),
      await post().field('nota', 'sin archivo'),
      await post().attach('file', Buffer.alloc(0), 'vacio.pdf'),
      await post().attach('otro', PDF, 'a.pdf'),
      await post().attach('file', PDF, 'a.pdf').attach('file', PDF, 'b.pdf'),
      await post().field('nota', 'x'.repeat(5000)).attach('file', PDF, 'a.pdf'),
      await post().set('Content-Type', 'multipart/form-data').send('sin boundary'),
      await post().set('Content-Type', multipart).send('--X\r\nincompleto'),
    ];
    for (const response of responses) {
      expect(response.status).toBe(400);
      expect(response.body).toEqual(errorBody('FILE_REQUIRED'));
    }
    expect(exams.exams).toHaveLength(0);
  });

  it.each([
    [422, 'EXAM_UNREADABLE', examUnreadable()],
    [503, 'EXAM_ANALYSIS_UNAVAILABLE', examAnalysisUnavailable()],
  ])('devuelve %d %s si falla la extracción', async (status, code, error) => {
    const { exams, extractor, post } = setup();
    extractor.extract.mockRejectedValue(error);
    const response = await post().attach('file', PDF, 'a.pdf');
    expect(response.status).toBe(status);
    expect(response.body).toEqual(errorBody(code));
    expect(exams.exams).toHaveLength(0);
  });

  it('devuelve 422 si no hay biomarcadores', async () => {
    const { extractor, post } = setup();
    extractor.extract.mockResolvedValue([]);
    const response = await post().attach('file', PDF, 'a.pdf');
    expect(response.status).toBe(422);
    expect(response.body).toEqual(errorBody('NO_BIOMARKERS_FOUND'));
  });

  it('devuelve 401 sin token o si la cuenta fue eliminada', async () => {
    const { app, exams, extractor, post } = setup();
    const anonymous = await request(app).post('/api/exams/upload').attach('file', PDF, 'a.pdf');
    expect(anonymous.status).toBe(401);
    expect(extractor.extract).not.toHaveBeenCalled();

    exams.add = () => Promise.reject(new UnauthenticatedError());
    const response = await post().attach('file', PDF, 'a.pdf');
    expect(response.status).toBe(401);
    expect(response.body).toEqual(errorBody('UNAUTHENTICATED'));
  });
});
