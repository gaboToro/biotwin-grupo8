import { Router, type Request } from 'express';
import { z } from 'zod';
import { getUserId } from '../../../shared/auth/requireAuth';
import { noStore } from '../../../shared/http/noStore';
import type { DeleteExamUseCase } from '../application/DeleteExamUseCase';
import { examNotFound, fileRequired } from '../application/errors';
import type { GetExamUseCase } from '../application/GetExamUseCase';
import type { ListExamsUseCase } from '../application/ListExamsUseCase';
import type { UploadExamUseCase } from '../application/UploadExamUseCase';
import { createExamFileUpload } from './examFileUpload';

const examIdSchema = z.uuid();

interface ExamsRouterOptions {
  uploadExam: UploadExamUseCase;
  listExams: ListExamsUseCase;
  getExam: GetExamUseCase;
  deleteExam: DeleteExamUseCase;
  maxUploadSizeMb: number;
}

// PostgreSQL daría un error con un id mal formado; para el paciente es un examen que no existe
function getExamId(req: Request): string {
  const { success, data } = examIdSchema.safeParse(req.params.id);
  if (!success) {
    throw examNotFound();
  }
  return data;
}

export function createExamsRouter({
  uploadExam,
  listExams,
  getExam,
  deleteExam,
  maxUploadSizeMb,
}: ExamsRouterOptions): Router {
  const router = Router();
  router.use(noStore);

  router.post('/upload', createExamFileUpload(maxUploadSizeMb), async (req, res) => {
    if (!req.file) {
      throw fileRequired();
    }
    const exam = await uploadExam.execute({
      patientId: getUserId(req),
      fileName: req.file.originalname,
      content: req.file.buffer,
    });
    res.status(201).json(exam);
  });

  router.get('/', async (req, res) => {
    res.json(await listExams.execute(getUserId(req)));
  });

  router.get('/:id', async (req, res) => {
    res.json(await getExam.execute(getUserId(req), getExamId(req)));
  });

  router.delete('/:id', async (req, res) => {
    await deleteExam.execute(getUserId(req), getExamId(req));
    res.json({ deleted: true });
  });

  return router;
}
