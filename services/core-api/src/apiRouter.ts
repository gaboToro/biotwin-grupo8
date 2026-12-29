import { Router, type RequestHandler } from 'express';

interface ApiRoutes {
  authRouter: Router;
  requireAuth: RequestHandler;
  // Módulos que exigen sesión, por prefijo: { '/exams': examsRouter }
  protectedRouters: Record<string, Router>;
}

export function createApiRouter({ authRouter, requireAuth, protectedRouters }: ApiRoutes): Router {
  const router = Router();
  router.use('/auth', authRouter);
  for (const [prefix, protectedRouter] of Object.entries(protectedRouters)) {
    router.use(prefix, requireAuth, protectedRouter);
  }
  return router;
}
