import { ConfigError, parseDatabaseUrl, parseEnv } from '../../src/shared/config/env';

const EXAMPLE_SECRET = 'reemplazar_con_secreto_jwt_seguro_min_32_caracteres';

const validEnv = {
  JWT_SECRET: 'clave-de-prueba-con-mas-de-32-caracteres',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
};

function captureError(action: () => unknown): Error {
  try {
    action();
  } catch (error) {
    return error as Error;
  }
  throw new Error('Se esperaba un error');
}

describe('parseEnv', () => {
  it('aplica los valores por defecto de .env.example', () => {
    expect(parseEnv(validEnv)).toEqual({
      nodeEnv: 'development',
      port: 4000,
      jwt: { secret: validEnv.JWT_SECRET, expiresIn: '7d' },
      uploads: {
        maxSizeMb: 5,
        allowedMimes: ['application/pdf', 'image/jpeg', 'image/png'],
      },
      rateLimit: { windowMs: 60_000, maxRequests: 60 },
      databaseUrl: validEnv.DATABASE_URL,
      redisUrl: validEnv.REDIS_URL,
      aiRagInternalUrl: 'http://localhost:8000',
    });
  });

  it('convierte los valores numéricos y las listas', () => {
    const config = parseEnv({
      ...validEnv,
      CORE_API_PORT: '5000',
      RATE_LIMIT_MAX_REQUESTS: '10',
      ALLOWED_UPLOAD_MIMES: 'application/pdf, image/png',
    });
    expect(config.port).toBe(5000);
    expect(config.rateLimit.maxRequests).toBe(10);
    expect(config.uploads.allowedMimes).toEqual(['application/pdf', 'image/png']);
  });

  it('lee las credenciales de Gmail y quita los espacios de la contraseña', () => {
    const smtp = { SMTP_USER: 'biotwin@gmail.com', SMTP_PASSWORD: 'abcd efgh ijkl mnop' };
    expect(parseEnv({ ...validEnv, ...smtp }).smtp).toEqual({
      user: 'biotwin@gmail.com',
      password: 'abcdefghijklmnop',
    });
    expect(parseEnv({ ...validEnv, SMTP_USER: '', SMTP_PASSWORD: '' }).smtp).toBeUndefined();
  });

  it.each([
    [{ SMTP_USER: 'biotwin@gmail.com' }, 'SMTP_PASSWORD'],
    [{ SMTP_PASSWORD: 'clave-privada' }, 'SMTP_USER'],
    [{ SMTP_USER: 'clave-privada', SMTP_PASSWORD: 'x' }, 'SMTP_USER'],
    [{ SMTP_USER: 'biotwin@gmail.com', SMTP_PASSWORD: '   ' }, 'SMTP_PASSWORD'],
  ])('no arranca con el correo a medio configurar: %#', (smtp, name) => {
    const error = captureError(() => parseEnv({ ...validEnv, ...smtp }));
    expect(error).toBeInstanceOf(ConfigError);
    expect(error.message).toContain(name);
    expect(error.message).not.toContain('clave-privada');
  });

  it.each(['JWT_SECRET', 'DATABASE_URL', 'REDIS_URL'])(
    'indica que falta %s, también si está vacía',
    (name) => {
      for (const value of [undefined, '']) {
        const error = captureError(() => parseEnv({ ...validEnv, [name]: value }));
        expect(error).toBeInstanceOf(ConfigError);
        expect(error.message).toContain(name);
      }
    }
  );

  it.each([
    ['JWT_SECRET', 'secreto-corto'],
    ['DATABASE_URL', 'mysql://user:clave-privada@host/db'],
    ['REDIS_URL', 'clave-privada'],
    ['CORE_API_PORT', '70000'],
    ['RATE_LIMIT_MAX_REQUESTS', '-7777'],
    ['NODE_ENV', 'valor-raro'],
    ['JWT_EXPIRES_IN', 'valor-raro'],
    ['ALLOWED_UPLOAD_MIMES', 'valor-raro'],
    ['AI_RAG_INTERNAL_URL', 'valor-raro'],
  ])('rechaza %s inválida sin imprimir su valor', (name, value) => {
    const error = captureError(() => parseEnv({ ...validEnv, [name]: value }));
    expect(error).toBeInstanceOf(ConfigError);
    expect(error.message).toContain(name);
    expect(error.message).not.toContain(value);
  });

  it('informa todas las variables que fallan a la vez', () => {
    const { message } = captureError(() => parseEnv({}));
    expect(message).toContain('JWT_SECRET');
    expect(message).toContain('DATABASE_URL');
    expect(message).toContain('REDIS_URL');
  });

  it('rechaza el JWT_SECRET de ejemplo solo en producción', () => {
    const env = { ...validEnv, JWT_SECRET: EXAMPLE_SECRET };
    expect(() => parseEnv({ ...env, NODE_ENV: 'development' })).not.toThrow();

    const error = captureError(() => parseEnv({ ...env, NODE_ENV: 'production' }));
    expect(error.message).toContain('JWT_SECRET');
    expect(error.message).not.toContain(EXAMPLE_SECRET);
  });
});

describe('parseDatabaseUrl', () => {
  it('solo exige DATABASE_URL', () => {
    expect(parseDatabaseUrl({ DATABASE_URL: validEnv.DATABASE_URL })).toBe(validEnv.DATABASE_URL);
    expect(() => parseDatabaseUrl({})).toThrow(/DATABASE_URL/);
  });
});
