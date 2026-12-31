import { Router } from 'express';
import { z } from 'zod';
import { getUserId } from '../../../shared/auth/requireAuth';
import { noStore } from '../../../shared/http/noStore';
import { parseBody } from '../../../shared/http/parseBody';
import type { GetPlanUseCase } from '../application/GetPlanUseCase';
import type { SyncStepsUseCase } from '../application/SyncStepsUseCase';

// Solo la forma; los rangos y las fechas los comprueba DailyActivity
const syncStepsSchema = z.object({
  date: z.string(),
  steps: z.number(),
  sleepHours: z.number().nullable().default(null),
});

interface ActivityUseCases {
  getPlan: GetPlanUseCase;
  syncSteps: SyncStepsUseCase;
}

export function createActivityRouter({ getPlan, syncSteps }: ActivityUseCases): Router {
  const router = Router();
  router.use(noStore);

  router.get('/plan', async (req, res) => {
    res.json(await getPlan.execute(getUserId(req)));
  });

  router.post('/steps', async (req, res) => {
    const input = parseBody(syncStepsSchema, req.body);
    res.json(await syncSteps.execute(getUserId(req), input));
  });

  return router;
}
