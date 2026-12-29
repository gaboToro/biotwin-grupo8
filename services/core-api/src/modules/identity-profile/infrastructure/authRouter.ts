import { Router } from 'express';
import { z } from 'zod';
import { noStore } from '../../../shared/http/noStore';
import { parseBody } from '../../../shared/http/parseBody';
import type { LoginUseCase } from '../application/LoginUseCase';
import type { RegisterPatientUseCase } from '../application/RegisterPatientUseCase';
import { MAX_PASSWORD_LENGTH } from '../domain/passwordPolicy';

// Solo comprueban la forma del cuerpo; las reglas de negocio están en el dominio
const registerSchema = z.object({
  fullName: z.string(),
  nationalId: z.string(),
  email: z.string(),
  password: z.string(),
  lopdpAccepted: z.boolean(),
});

const loginSchema = z.object({
  identifier: z.string(),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

interface AuthUseCases {
  registerPatient: RegisterPatientUseCase;
  login: LoginUseCase;
}

export function createAuthRouter({ registerPatient, login }: AuthUseCases): Router {
  const router = Router();
  router.use(noStore);

  router.post('/register', async (req, res) => {
    res.status(201).json(await registerPatient.execute(parseBody(registerSchema, req.body)));
  });

  router.post('/login', async (req, res) => {
    res.json(await login.execute(parseBody(loginSchema, req.body)));
  });

  return router;
}
