import { Router } from 'express';
import { getUserId } from '../../../shared/auth/requireAuth';
import { noStore } from '../../../shared/http/noStore';
import type { GetTwinSummaryUseCase } from '../application/GetTwinSummaryUseCase';

interface TwinUseCases {
  getTwinSummary: GetTwinSummaryUseCase;
}

export function createTwinRouter({ getTwinSummary }: TwinUseCases): Router {
  const router = Router();
  router.use(noStore);

  router.get('/summary', async (req, res) => {
    res.json(await getTwinSummary.execute(getUserId(req)));
  });

  return router;
}
