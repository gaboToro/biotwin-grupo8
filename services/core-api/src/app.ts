import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './shared/http/errorHandler';
import { createHealthRouter, type HealthChecks } from './shared/http/healthRouter';
import { createRateLimiter, type RateLimitOptions } from './shared/http/rateLimiter';

export interface AppDependencies {
  rateLimit: RateLimitOptions;
  healthChecks: HealthChecks;
  healthTimeoutMs?: number;
  // Rutas de los módulos, montadas en /api
  apiRouter?: Router;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.use(helmet());
  app.use(createHealthRouter(deps.healthChecks, deps.healthTimeoutMs ?? 2_000));

  // El límite va antes de leer el JSON para que también cuente las solicitudes inválidas
  app.use('/api', createRateLimiter(deps.rateLimit), express.json({ limit: '100kb' }));
  if (deps.apiRouter) {
    app.use('/api', deps.apiRouter);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
