import type { Request, RequestHandler } from 'express';
import { AppError } from '../errors/AppError';

declare global {
  // Forma prevista por Express para ampliar Request
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

interface TokenVerifier {
  verify(token: string): string;
}

export function createRequireAuth(tokens: TokenVerifier): RequestHandler {
  return (req, _res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    try {
      if (!token) {
        throw new Error('Token ausente');
      }
      req.userId = tokens.verify(token);
    } catch (cause) {
      throw new AppError(
        'UNAUTHORIZED',
        'UNAUTHENTICATED',
        'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
        { cause }
      );
    }
    next();
  };
}

// Única fuente de identidad (anti-IDOR): nunca usar un id de body, query o params
export function getUserId(req: Request): string {
  if (!req.userId) {
    throw new Error('Ruta sin middleware de autenticación');
  }
  return req.userId;
}
