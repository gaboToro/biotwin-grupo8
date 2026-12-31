import { Router } from 'express';
import { z } from 'zod';
import { getUserId } from '../../../shared/auth/requireAuth';
import { noStore } from '../../../shared/http/noStore';
import { parseBody } from '../../../shared/http/parseBody';
import type { RedeemWeeklyRewardUseCase } from '../application/RedeemWeeklyRewardUseCase';

const redeemSchema = z.object({ rewardId: z.string() });

interface RewardsUseCases {
  redeemReward: RedeemWeeklyRewardUseCase;
}

export function createRewardsRouter({ redeemReward }: RewardsUseCases): Router {
  const router = Router();
  router.use(noStore);

  router.post('/redeem', async (req, res) => {
    const { rewardId } = parseBody(redeemSchema, req.body);
    res.json(await redeemReward.execute(getUserId(req), rewardId));
  });

  return router;
}
