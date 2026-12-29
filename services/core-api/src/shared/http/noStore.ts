import type { RequestHandler } from 'express';

// Para respuestas con tokens o datos personales
export const noStore: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};
