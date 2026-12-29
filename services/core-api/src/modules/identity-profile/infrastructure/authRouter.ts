import { Router } from 'express';
import { z } from 'zod';
import type { LoginUseCase } from '../application/LoginUseCase';
import type { RegisterPatientUseCase } from '../application/RegisterPatientUseCase';
import { ValidationError } from '../domain/errors';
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

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ValidationError('Revisa los datos ingresados e inténtalo de nuevo.');
  }
  return result.data;
}

interface AuthUseCases {
  registerPatient: RegisterPatientUseCase;
  login: LoginUseCase;
}

export function createAuthRouter({ registerPatient, login }: AuthUseCases): Router {
  const router = Router();

  // Las respuestas incluyen un token: no deben guardarse en caché
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post('/register', async (req, res) => {
    res.status(201).json(await registerPatient.execute(parseBody(registerSchema, req.body)));
  });

  router.post('/login', async (req, res) => {
    res.json(await login.execute(parseBody(loginSchema, req.body)));
  });

  return router;
}
