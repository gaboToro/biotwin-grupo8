import { Router } from 'express';
import request from 'supertest';
import { createApiRouter } from '../../src/apiRouter';
import { examAnalysisUnavailable, examUnreadable } from '../../src/modules/exams/application/errors';
import { DeleteExamUseCase } from '../../src/modules/exams/application/DeleteExamUseCase';
import { GetExamUseCase } from '../../src/modules/exams/application/GetExamUseCase';
import { ListExamsUseCase } from '../../src/modules/exams/application/ListExamsUseCase';
import { UploadExamUseCase } from '../../src/modules/exams/application/UploadExamUseCase';
import { MedicalExamDocument } from '../../src/modules/exams/domain/MedicalExamDocument';
import { createExamsRouter } from '../../src/modules/exams/infrastructure/examsRouter';
import { JwtService } from '../../src/shared/auth/JwtService';
import { createRequireAuth } from '../../src/shared/auth/requireAuth';
import { UnauthenticatedError } from '../../src/shared/errors/UnauthenticatedError';
import { buildTestApp } from '../testApp';
import {
  buildReadings,
  DOC_09_BIOMARKERS,
  InMemoryExamRepository,
  PDF,
  StubBiomarkerExtractor,
} from './fakes';

const FIVE_MB = 5 * 1024 * 1024;
const PATIENT_ID = '3f0c1a52-6f0e-4a53-9d53-0d9a0f3c8b11';
const OTHER_PATIENT_ID = '8b1d7c0e-2f43-4c1b-a0a5-6f2f1f0c9d22';
const EXAM_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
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
      requireAuth: createRequireAuth(tokens, async () => true),
      protectedRouters: {
        '/exams': createExamsRouter({
          uploadExam,
          listExams: new ListExamsUseCase(exams),
          getExam: new GetExamUseCase(exams),
          deleteExam: new DeleteExamUseCase(exams),
          maxUploadSizeMb: 5,
        }),
      },
    }),
  });
  const post = () =>
    request(app)
      .post('/api/exams/upload')
      .set('Authorization', `Bearer ${tokens.issue(PATIENT_ID)}`);
  const as = (patientId: string) => {
    const authorization = `Bearer ${tokens.issue(patientId)}`;
    return {
      get: (path = '') => request(app).get(`/api/exams${path}`).set('Authorization', authorization),
      delete: (path: string) =>
        request(app).delete(`/api/exams${path}`).set('Authorization', authorization),
    };
  };
  const addExam = (
    overrides: Partial<Parameters<typeof MedicalExamDocument.create>[0]> = {}
  ): MedicalExamDocument => {
    const exam = MedicalExamDocument.create({
      id: EXAM_ID,
      patientId: PATIENT_ID,
      fileName: 'Laboratorio.pdf',
      fileType: 'PDF',
      uploadedAt: new Date('2026-11-14T10:30:00Z'),
      readings: buildReadings(),
      ...overrides,
    });
    exams.exams.push(exam);
    return exam;
  };
  return { app, exams, extractor, post, as, addExam };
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

describe('GET /api/exams', () => {
  it('devuelve los exámenes del más reciente al más antiguo, con el contrato exacto', async () => {
    const { as, addExam } = setup();
    addExam({
      id: '0b9f3c1e-55d4-4f0e-8d51-0c1c2f4f7a01',
      fileName: 'Antiguo.jpg',
      fileType: 'JPG',
      uploadedAt: new Date('2026-10-10T08:45:00Z'),
      readings: buildReadings([DOC_09_BIOMARKERS[3]!]),
    });
    addExam();
    const response = await as(PATIENT_ID).get();
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: EXAM_ID,
        fileName: 'Laboratorio.pdf',
        fileType: 'PDF',
        uploadedAt: '2026-11-14T10:30:00.000Z',
        outOfTargetCount: 3,
      },
      {
        id: '0b9f3c1e-55d4-4f0e-8d51-0c1c2f4f7a01',
        fileName: 'Antiguo.jpg',
        fileType: 'JPG',
        uploadedAt: '2026-10-10T08:45:00.000Z',
        outOfTargetCount: 0,
      },
    ]);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('devuelve una lista vacía sin exámenes propios', async () => {
    const { as, addExam } = setup();
    addExam();
    const response = await as(OTHER_PATIENT_ID).get();
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});

describe('GET /api/exams/:id', () => {
  it('devuelve el detalle exacto, sin fileUrl', async () => {
    const { as, addExam } = setup();
    addExam({ readings: buildReadings([DOC_09_BIOMARKERS[3]!, DOC_09_BIOMARKERS[0]!]) });
    const response = await as(PATIENT_ID).get(`/${EXAM_ID}`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: EXAM_ID,
      fileName: 'Laboratorio.pdf',
      fileType: 'PDF',
      uploadedAt: '2026-11-14T10:30:00.000Z',
      biomarkers: [
        {
          code: 'TRIGLYCERIDES',
          name: 'Triglicéridos (grasas)',
          value: 212,
          unit: 'mg/dL',
          targetLabel: 'Meta: menos de 150',
          status: 'HIGH',
          inTarget: false,
          scaleMin: 0,
          scaleTargetMin: 0,
          scaleTargetMax: 150,
          scaleMax: 300,
        },
        {
          code: 'BP',
          name: 'Presión arterial',
          value: '118/76',
          unit: 'mmHg',
          targetLabel: 'Meta: de 90/60 a 119/79',
          status: 'OPTIMAL',
          inTarget: true,
        },
      ],
    });
  });
});

describe('DELETE /api/exams/:id', () => {
  it('elimina una vez; después el examen ya no existe', async () => {
    const { as, addExam } = setup();
    addExam();
    const patient = as(PATIENT_ID);
    const first = await patient.delete(`/${EXAM_ID}`);
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ deleted: true });

    expect((await patient.delete(`/${EXAM_ID}`)).status).toBe(404);
    expect((await patient.get(`/${EXAM_ID}`)).status).toBe(404);
    expect((await patient.get()).body).toEqual([]);
  });
});

describe('Acceso a exámenes', () => {
  it('responde igual si el examen es ajeno, no existe o el id es inválido, y no borra nada', async () => {
    const { exams, as, addExam } = setup();
    addExam();
    const findById = jest.spyOn(exams, 'findByIdForPatient');
    const other = as(OTHER_PATIENT_ID);
    const responses = [
      await other.get(`/${EXAM_ID}`),
      await other.delete(`/${EXAM_ID}`),
      await other.get('/11111111-1111-4111-8111-111111111111'),
      await other.delete('/11111111-1111-4111-8111-111111111111'),
      await other.get('/no-es-uuid'),
      await other.delete('/no-es-uuid'),
      await other.get(`/${EXAM_ID}'--`),
    ];
    for (const response of responses) {
      expect(response.status).toBe(404);
      expect(response.body).toEqual(responses[0]!.body);
    }
    expect(responses[0]!.body).toEqual(errorBody('EXAM_NOT_FOUND'));
    expect(findById).not.toHaveBeenCalledWith(expect.anything(), 'no-es-uuid');
    expect((await as(PATIENT_ID).get(`/${EXAM_ID}`)).status).toBe(200);
  });

  it('devuelve 401 sin token en las tres rutas', async () => {
    const { app, exams, addExam } = setup();
    addExam();
    for (const response of [
      await request(app).get('/api/exams'),
      await request(app).get(`/api/exams/${EXAM_ID}`),
      await request(app).delete(`/api/exams/${EXAM_ID}`),
    ]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual(errorBody('UNAUTHENTICATED'));
    }
    expect(exams.exams).toHaveLength(1);
  });
});
