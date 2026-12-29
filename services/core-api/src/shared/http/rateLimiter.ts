import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../errors/AppError';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
}

// Contador por IP en memoria: se reinicia con el proceso y no se comparte entre instancias
export function createRateLimiter({ windowMs, maxRequests }: RateLimitOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit: maxRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(
        new AppError(
          'RATE_LIMITED',
          'TOO_MANY_REQUESTS',
          'Has realizado demasiadas solicitudes. Espera un momento e inténtalo de nuevo.'
        )
      );
    },
  });
}
