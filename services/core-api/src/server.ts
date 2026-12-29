import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import type { Router } from 'express';
import type { Pool } from 'pg';
import { createApiRouter } from './apiRouter';
import { createApp } from './app';
import { GetProfileUseCase } from './modules/identity-profile/application/GetProfileUseCase';
import { LoginUseCase } from './modules/identity-profile/application/LoginUseCase';
import { RegisterPatientUseCase } from './modules/identity-profile/application/RegisterPatientUseCase';
import { UpdateProfileUseCase } from './modules/identity-profile/application/UpdateProfileUseCase';
import { createAuthRouter } from './modules/identity-profile/infrastructure/authRouter';
import { PostgresBodyMetricsRepository } from './modules/identity-profile/infrastructure/PostgresBodyMetricsRepository';
import { PostgresPatientRepository } from './modules/identity-profile/infrastructure/PostgresPatientRepository';
import { createProfileRouter } from './modules/identity-profile/infrastructure/profileRouter';
import { ScryptPasswordHasher } from './modules/identity-profile/infrastructure/ScryptPasswordHasher';
import { JwtService } from './shared/auth/JwtService';
import { createRequireAuth } from './shared/auth/requireAuth';
import { closeRedis, connectRedis, createRedisClient, pingRedis } from './shared/cache/redisClient';
import { ConfigError, loadConfig, type AppConfig } from './shared/config/env';
import { createPool, pingPostgres } from './shared/database/pool';
import { describeError } from './shared/errors/describeError';
import { createShutdown } from './shared/lifecycle/shutdown';

const SHUTDOWN_TIMEOUT_MS = 10_000;

// Conecta los módulos con sus adaptadores reales
function buildApiRouter(config: AppConfig, pool: Pool): Router {
  const tokens = new JwtService(config.jwt);
  const identity = {
    patients: new PostgresPatientRepository(pool),
    bodyMetrics: new PostgresBodyMetricsRepository(pool),
    passwordHasher: new ScryptPasswordHasher(),
    tokenIssuer: tokens,
  };
  return createApiRouter({
    authRouter: createAuthRouter({
      registerPatient: new RegisterPatientUseCase({
        ...identity,
        now: () => new Date(),
        generateId: randomUUID,
      }),
      login: new LoginUseCase(identity),
    }),
    requireAuth: createRequireAuth(tokens),
    protectedRouters: {
      '/profile': createProfileRouter({
        getProfile: new GetProfileUseCase(identity),
        updateProfile: new UpdateProfileUseCase(identity),
      }),
    },
  });
}

function start(): void {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  const redis = createRedisClient(config.redisUrl);
  connectRedis(redis);

  const app = createApp({
    rateLimit: config.rateLimit,
    healthChecks: { postgres: () => pingPostgres(pool), redis: () => pingRedis(redis) },
    apiRouter: buildApiRouter(config, pool),
  });
  const server = createServer(app);

  const shutdown = createShutdown({
    closeServer: promisify(server.close.bind(server)),
    closeConnections: [() => pool.end(), () => closeRedis(redis)],
    timeoutMs: SHUTDOWN_TIMEOUT_MS,
    exit: (code) => process.exit(code),
  });
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  server.on('error', (error) => {
    console.error('[server] No se pudo iniciar', describeError(error));
    process.exit(1);
  });
  server.listen(config.port, () => {
    console.info(`[server] core-api escuchando en el puerto ${config.port}`);
  });
}

try {
  start();
} catch (error) {
  // El mensaje de ConfigError es seguro: nombra las variables, nunca sus valores
  console.error(error instanceof ConfigError ? error.message : describeError(error));
  process.exit(1);
}
