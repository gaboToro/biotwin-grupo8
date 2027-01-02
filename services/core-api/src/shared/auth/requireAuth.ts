import type { Request, RequestHandler } from 'express';
import { UnauthenticatedError } from '../errors/UnauthenticatedError';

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

// `accountExists` se consulta en cada solicitud, sin caché: al eliminar la cuenta, su token
// deja de servir de inmediato en todas las réplicas
export function createRequireAuth(
  tokens: TokenVerifier,
  accountExists: (userId: string) => Promise<boolean>
): RequestHandler {
  return async (req, _res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    let userId: string;
    try {
      if (!token) {
        throw new Error('Token ausente');
      }
      userId = tokens.verify(token);
    } catch (cause) {
      throw new UnauthenticatedError({ cause });
    }
    // Fuera del try: un fallo de la base no es un 401, que cerraría la sesión en la app
    if (!(await accountExists(userId))) {
      throw new UnauthenticatedError();
    }
    req.userId = userId;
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
