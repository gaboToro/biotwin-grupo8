import type { Router } from 'express';
import { createApp, type AppDependencies } from '../src/app';

// Aplicación con dependencias simuladas; cada prueba reemplaza solo lo que necesita
export function buildTestApp(overrides: Partial<AppDependencies> & { apiRouter?: Router } = {}) {
  return createApp({
    rateLimit: { windowMs: 60_000, maxRequests: 60 },
    healthChecks: { postgres: async () => undefined, redis: async () => undefined },
    ...overrides,
  });
}
