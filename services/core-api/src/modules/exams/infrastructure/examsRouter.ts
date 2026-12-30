import { Router } from 'express';
import { getUserId } from '../../../shared/auth/requireAuth';
import { noStore } from '../../../shared/http/noStore';
import { fileRequired } from '../application/errors';
import type { UploadExamUseCase } from '../application/UploadExamUseCase';
import { createExamFileUpload } from './examFileUpload';

interface ExamsRouterOptions {
  uploadExam: UploadExamUseCase;
  maxUploadSizeMb: number;
}

export function createExamsRouter({ uploadExam, maxUploadSizeMb }: ExamsRouterOptions): Router {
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

  return router;
}
