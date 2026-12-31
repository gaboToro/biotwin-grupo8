import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Valor público de .env.example: nunca debe usarse en producción
const EXAMPLE_JWT_SECRET = 'reemplazar_con_secreto_jwt_seguro_min_32_caracteres';

// Raíz del monorepo; src/ y dist/ tienen la misma profundidad
const ROOT_ENV_FILE = path.resolve(__dirname, '../../../../../.env');

type EnvSource = Record<string, string | undefined>;

export class ConfigError extends Error {
  override readonly name = 'ConfigError';
}

const REQUIRED = 'es obligatoria';

const integer = (defaultValue: number, max = Number.MAX_SAFE_INTEGER) => {
  const message = `debe ser un número entero entre 1 y ${max}`;
  return z
    .string()
    .regex(/^\d+$/, message)
    .transform(Number)
    .refine((value) => value >= 1 && value <= max, message)
    .default(defaultValue);
};

const url = (protocol: RegExp, example: string) =>
  z.url({
    protocol,
    error: (issue) => (issue.input === undefined ? REQUIRED : `debe ser una URL ${example}`),
  });

const databaseSchema = z.object({
  DATABASE_URL: url(/^postgres(ql)?$/, 'postgresql://'),
});

const envSchema = databaseSchema
  .extend({
    NODE_ENV: z
      .enum(['development', 'test', 'production'], {
        error: 'debe ser development, test o production',
      })
      .default('development'),
    CORE_API_PORT: integer(4000, 65_535),
    JWT_SECRET: z.string({ error: REQUIRED }).min(32, 'debe tener al menos 32 caracteres'),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^\d+[smhd]$/, 'debe ser una duración como 15m, 12h o 7d')
      .default('7d'),
    MAX_UPLOAD_SIZE_MB: integer(5),
    ALLOWED_UPLOAD_MIMES: z
      .string()
      .default('application/pdf,image/jpeg,image/png')
      .transform((value) => value.split(',').map((mime) => mime.trim()))
      .refine(
        (mimes) => mimes.every((mime) => /^[\w.+-]+\/[\w.+-]+$/.test(mime)),
        'debe ser una lista de tipos MIME separados por comas'
      ),
    // setTimeout no admite más de 2^31 - 1 ms
    RATE_LIMIT_WINDOW_MS: integer(60_000, 2_147_483_647),
    RATE_LIMIT_MAX_REQUESTS: integer(60),
    REDIS_URL: url(/^rediss?$/, 'redis://'),
    SMTP_USER: z.email('debe ser un correo de Gmail').optional(),
    // Google muestra la contraseña de aplicación con espacios
    SMTP_PASSWORD: z
      .string()
      .transform((value) => value.replace(/\s/g, ''))
      .refine((value) => value !== '', 'no puede estar vacía')
      .optional(),
    AI_RAG_INTERNAL_URL: url(/^https?$/, 'http://').default('http://localhost:8000'),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.JWT_SECRET !== EXAMPLE_JWT_SECRET, {
    path: ['JWT_SECRET'],
    message: 'no puede ser el valor de ejemplo en producción',
  })
  .refine((env) => !env.SMTP_USER || env.SMTP_PASSWORD, {
    path: ['SMTP_PASSWORD'],
    message: 'es obligatoria si se define SMTP_USER',
  })
  .refine((env) => !env.SMTP_PASSWORD || env.SMTP_USER, {
    path: ['SMTP_USER'],
    message: 'es obligatoria si se define SMTP_PASSWORD',
  });

// Solo informa nombre y motivo: el valor recibido nunca aparece en el mensaje
function validate<T>(schema: z.ZodType<T>, source: EnvSource): T {
  // Una variable vacía (VAR=) equivale a no definirla
  const defined = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = schema.safeParse(defined);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
    throw new ConfigError(`Configuración inválida:\n${details.join('\n')}`);
  }
  return result.data;
}

export function parseEnv(source: EnvSource) {
  const env = validate(envSchema, source);
  return {
    nodeEnv: env.NODE_ENV,
    port: env.CORE_API_PORT,
    jwt: { secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN },
    uploads: { maxSizeMb: env.MAX_UPLOAD_SIZE_MB, allowedMimes: env.ALLOWED_UPLOAD_MIMES },
    rateLimit: { windowMs: env.RATE_LIMIT_WINDOW_MS, maxRequests: env.RATE_LIMIT_MAX_REQUESTS },
    databaseUrl: env.DATABASE_URL,
    redisUrl: env.REDIS_URL,
    aiRagInternalUrl: env.AI_RAG_INTERNAL_URL,
    // Opcional: sin correo solo deja de funcionar el canje de premios
    smtp:
      env.SMTP_USER && env.SMTP_PASSWORD
        ? { user: env.SMTP_USER, password: env.SMTP_PASSWORD }
        : undefined,
  };
}

export type AppConfig = ReturnType<typeof parseEnv>;

export function parseDatabaseUrl(source: EnvSource): string {
  return validate(databaseSchema, source).DATABASE_URL;
}

// Si .env no existe (contenedor o CI) quedan solo las variables del proceso, que tienen prioridad
function readEnvironment(): EnvSource {
  dotenv.config({ path: ROOT_ENV_FILE, quiet: true });
  return process.env;
}

export const loadConfig = (): AppConfig => parseEnv(readEnvironment());

export const loadDatabaseUrl = (): string => parseDatabaseUrl(readEnvironment());
