import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import type { Router } from 'express';
import type { Pool } from 'pg';
import { createApiRouter } from './apiRouter';
import { createApp } from './app';
import type { ExamUploadedAndParsedEvent } from './modules/exams/application/ExamUploadedAndParsedEvent';
import { GetPlanUseCase } from './modules/activity-rewards/application/GetPlanUseCase';
import type { RewardMailer } from './modules/activity-rewards/application/ports';
import { RedeemWeeklyRewardUseCase } from './modules/activity-rewards/application/RedeemWeeklyRewardUseCase';
import { SyncStepsUseCase } from './modules/activity-rewards/application/SyncStepsUseCase';
import { createActivityRouter } from './modules/activity-rewards/infrastructure/activityRouter';
import { generateVoucherCode } from './modules/activity-rewards/infrastructure/generateVoucherCode';
import { PostgresActivityRepository } from './modules/activity-rewards/infrastructure/PostgresActivityRepository';
import { PostgresRewardVoucherRepository } from './modules/activity-rewards/infrastructure/PostgresRewardVoucherRepository';
import { RedisWeeklyStepsCache } from './modules/activity-rewards/infrastructure/RedisWeeklyStepsCache';
import { createRewardsRouter } from './modules/activity-rewards/infrastructure/rewardsRouter';
import {
  createGmailTransport,
  DisabledRewardMailer,
  SmtpRewardMailer,
} from './modules/activity-rewards/infrastructure/SmtpRewardMailer';
import { GetTwinSummaryUseCase } from './modules/digital-twin/application/GetTwinSummaryUseCase';
import { AiRagTwinEvaluator } from './modules/digital-twin/infrastructure/AiRagTwinEvaluator';
import { RedisTwinCache } from './modules/digital-twin/infrastructure/RedisTwinCache';
import { createTwinRouter } from './modules/digital-twin/infrastructure/twinRouter';
import { DeleteExamUseCase } from './modules/exams/application/DeleteExamUseCase';
import { GetExamUseCase } from './modules/exams/application/GetExamUseCase';
import { ListExamsUseCase } from './modules/exams/application/ListExamsUseCase';
import { UploadExamUseCase } from './modules/exams/application/UploadExamUseCase';
import { AiRagBiomarkerExtractor } from './modules/exams/infrastructure/AiRagBiomarkerExtractor';
import { createExamsRouter } from './modules/exams/infrastructure/examsRouter';
import { PostgresExamRepository } from './modules/exams/infrastructure/PostgresExamRepository';
import { CancelSubscriptionUseCase } from './modules/identity-profile/application/CancelSubscriptionUseCase';
import { GetProfileUseCase } from './modules/identity-profile/application/GetProfileUseCase';
import { LoginUseCase } from './modules/identity-profile/application/LoginUseCase';
import { RegisterPatientUseCase } from './modules/identity-profile/application/RegisterPatientUseCase';
import { UpdateProfileUseCase } from './modules/identity-profile/application/UpdateProfileUseCase';
import { UpgradeSubscriptionUseCase } from './modules/identity-profile/application/UpgradeSubscriptionUseCase';
import { createAuthRouter } from './modules/identity-profile/infrastructure/authRouter';
import { PostgresBodyMetricsRepository } from './modules/identity-profile/infrastructure/PostgresBodyMetricsRepository';
import { PostgresPatientRepository } from './modules/identity-profile/infrastructure/PostgresPatientRepository';
import { createProfileRouter } from './modules/identity-profile/infrastructure/profileRouter';
import { ScryptPasswordHasher } from './modules/identity-profile/infrastructure/ScryptPasswordHasher';
import { createSubscriptionRouter } from './modules/identity-profile/infrastructure/subscriptionRouter';
import { JwtService } from './shared/auth/JwtService';
import { createRequireAuth } from './shared/auth/requireAuth';
import {
  closeRedis,
  connectRedis,
  createRedisClient,
  pingRedis,
  type RedisClient,
} from './shared/cache/redisClient';
import { ConfigError, loadConfig, type AppConfig } from './shared/config/env';
import { createPool, pingPostgres } from './shared/database/pool';
import { describeError } from './shared/errors/describeError';
import { InMemoryEventPublisher } from './shared/events/InMemoryEventPublisher';
import { createShutdown } from './shared/lifecycle/shutdown';

const SHUTDOWN_TIMEOUT_MS = 10_000;
// Holgura sobre los 15 s que ai-rag-api espera a Gemini
const AI_RAG_TIMEOUT_MS = 25_000;
// Gemini puede tardar unos 10 s en cada una de las 4 zonas
const AI_TWIN_TIMEOUT_MS = 45_000;
// Más allá de esto, PostgreSQL responde antes que la caché
const CACHE_TIMEOUT_MS = 250;
const EMAIL_TIMEOUT_MS = 15_000;

// No se comprueba la conexión: un corte de Gmail no debe impedir el arranque
function createRewardMailer(smtp: AppConfig['smtp']): RewardMailer {
  if (!smtp) {
    console.warn('[rewards] Correo sin configurar: el canje de premios no estará disponible');
    return new DisabledRewardMailer();
  }
  return new SmtpRewardMailer(createGmailTransport(smtp), {
    from: smtp.user,
    timeoutMs: EMAIL_TIMEOUT_MS,
  });
}

// Conecta los módulos con sus adaptadores reales
function buildApiRouter(config: AppConfig, pool: Pool, redis: RedisClient): Router {
  const tokens = new JwtService(config.jwt);
  const identity = {
    patients: new PostgresPatientRepository(pool),
    bodyMetrics: new PostgresBodyMetricsRepository(pool),
    passwordHasher: new ScryptPasswordHasher(),
    tokenIssuer: tokens,
  };
  const exams = new PostgresExamRepository(pool);
  const events = new InMemoryEventPublisher<ExamUploadedAndParsedEvent>();
  const activity = {
    activities: new PostgresActivityRepository(pool),
    cache: new RedisWeeklyStepsCache(redis, { timeoutMs: CACHE_TIMEOUT_MS }),
    now: () => new Date(),
  };
  const twinCache = new RedisTwinCache(redis, { timeoutMs: CACHE_TIMEOUT_MS });
  // Solo libera espacio: un resultado de otros datos nunca se usa, aunque siga guardado
  events.subscribe('ExamUploadedAndParsed', ({ patientId }) => twinCache.delete(patientId));
  // digital-twin no importa los otros módulos: las lecturas y los pasos se consultan desde aquí
  const twinReadings = {
    findAll: async (patientId: string) =>
      (await exams.findAllByPatient(patientId)).flatMap(({ readings, uploadedAt }) =>
        readings.map(({ code, value, unit }) => ({ code, value, unit, measuredAt: uploadedAt }))
      ),
  };
  const twinSteps = {
    find: (patientId: string, from: string, to: string) =>
      activity.activities.findSteps(patientId, from, to),
  };
  // activity-rewards no importa identity-profile: el plan y el correo se consultan desde aquí
  const recipients = {
    find: async (patientId: string) => {
      const account = await identity.patients.findById(patientId);
      return account && { email: account.email.value, hasPlus: account.planTier === 'PLUS' };
    },
  };
  const plans = {
    hasPlus: async (patientId: string) => (await recipients.find(patientId))?.hasPlus ?? false,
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
      '/subscription': createSubscriptionRouter({
        upgradeSubscription: new UpgradeSubscriptionUseCase(identity.patients),
        cancelSubscription: new CancelSubscriptionUseCase(identity.patients),
      }),
      '/exams': createExamsRouter({
        uploadExam: new UploadExamUseCase({
          exams,
          extractor: new AiRagBiomarkerExtractor({
            baseUrl: config.aiRagInternalUrl,
            timeoutMs: AI_RAG_TIMEOUT_MS,
          }),
          events,
          now: () => new Date(),
          generateId: randomUUID,
        }),
        listExams: new ListExamsUseCase(exams),
        getExam: new GetExamUseCase(exams),
        deleteExam: new DeleteExamUseCase(exams),
        maxUploadSizeMb: config.uploads.maxSizeMb,
      }),
      '/twin': createTwinRouter({
        getTwinSummary: new GetTwinSummaryUseCase({
          readings: twinReadings,
          dailySteps: twinSteps,
          evaluator: new AiRagTwinEvaluator({
            baseUrl: config.aiRagInternalUrl,
            timeoutMs: AI_TWIN_TIMEOUT_MS,
          }),
          cache: twinCache,
          now: () => new Date(),
        }),
      }),
      '/activity': createActivityRouter({
        getPlan: new GetPlanUseCase(activity),
        syncSteps: new SyncStepsUseCase({ ...activity, plans }),
      }),
      '/rewards': createRewardsRouter({
        redeemReward: new RedeemWeeklyRewardUseCase({
          activities: activity.activities,
          vouchers: new PostgresRewardVoucherRepository(pool),
          recipients,
          mailer: createRewardMailer(config.smtp),
          generateCode: generateVoucherCode,
          generateId: randomUUID,
          now: activity.now,
        }),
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
    apiRouter: buildApiRouter(config, pool, redis),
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
