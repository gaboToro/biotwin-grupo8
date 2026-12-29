import { Router } from 'express';

type HealthCheck = () => Promise<void>;

export interface HealthChecks {
  postgres: HealthCheck;
  redis: HealthCheck;
}

async function probe(check: HealthCheck, timeoutMs: number): Promise<'up' | 'down'> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<'down'>((resolve) => {
    timer = setTimeout(() => resolve('down'), timeoutMs);
  });
  try {
    return await Promise.race([check().then(() => 'up' as const), timeout]);
  } catch {
    return 'down';
  } finally {
    clearTimeout(timer);
  }
}

export function createHealthRouter(checks: HealthChecks, timeoutMs: number): Router {
  const router = Router();
  router.get('/health', async (_req, res) => {
    const [postgres, redis] = await Promise.all([
      probe(checks.postgres, timeoutMs),
      probe(checks.redis, timeoutMs),
    ]);
    const healthy = postgres === 'up' && redis === 'up';
    res
      .status(healthy ? 200 : 503)
      .set('Cache-Control', 'no-store')
      .json({ status: healthy ? 'ok' : 'degraded', dependencies: { postgres, redis } });
  });
  return router;
}
