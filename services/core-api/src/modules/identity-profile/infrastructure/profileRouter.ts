import { Router } from 'express';
import { z } from 'zod';
import { getUserId } from '../../../shared/auth/requireAuth';
import { noStore } from '../../../shared/http/noStore';
import { parseBody } from '../../../shared/http/parseBody';
import type { DeleteAccountUseCase } from '../application/DeleteAccountUseCase';
import type { GetProfileUseCase } from '../application/GetProfileUseCase';
import type { UpdateProfileUseCase } from '../application/UpdateProfileUseCase';
import { MAX_PASSWORD_LENGTH } from '../domain/passwordPolicy';

// Únicos campos editables; cualquier otro (id, planTier, nationalId) se descarta
const updateProfileSchema = z.object({
  fullName: z.string().optional(),
  email: z.string().optional(),
  currentPassword: z.string().max(MAX_PASSWORD_LENGTH).optional(),
  newPassword: z.string().optional(),
});

interface ProfileUseCases {
  getProfile: GetProfileUseCase;
  updateProfile: UpdateProfileUseCase;
  deleteAccount: DeleteAccountUseCase;
}

export function createProfileRouter({
  getProfile,
  updateProfile,
  deleteAccount,
}: ProfileUseCases): Router {
  const router = Router();
  router.use(noStore);

  router.get('/me', async (req, res) => {
    res.json(await getProfile.execute(getUserId(req)));
  });

  router.patch('/me', async (req, res) => {
    const input = parseBody(updateProfileSchema, req.body);
    res.json(await updateProfile.execute(getUserId(req), input));
  });

  router.delete('/me', async (req, res) => {
    res.json(await deleteAccount.execute(getUserId(req)));
  });

  return router;
}
