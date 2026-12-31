import { Router } from 'express';
import { z } from 'zod';
import { getUserId } from '../../../shared/auth/requireAuth';
import { noStore } from '../../../shared/http/noStore';
import { parseBody } from '../../../shared/http/parseBody';
import type { CancelSubscriptionUseCase } from '../application/CancelSubscriptionUseCase';
import type { UpgradeSubscriptionUseCase } from '../application/UpgradeSubscriptionUseCase';

// Se valida por contrato (DOC-09), pero no se guarda: sin cobros ni renovaciones nadie lo usa
const upgradeSchema = z.object({ billingCycle: z.enum(['MONTHLY', 'YEARLY']) });

interface SubscriptionUseCases {
  upgradeSubscription: UpgradeSubscriptionUseCase;
  cancelSubscription: CancelSubscriptionUseCase;
}

export function createSubscriptionRouter({
  upgradeSubscription,
  cancelSubscription,
}: SubscriptionUseCases): Router {
  const router = Router();
  router.use(noStore);

  router.post('/upgrade', async (req, res) => {
    parseBody(upgradeSchema, req.body);
    res.json(await upgradeSubscription.execute(getUserId(req)));
  });

  router.post('/cancel', async (req, res) => {
    res.json(await cancelSubscription.execute(getUserId(req)));
  });

  return router;
}
