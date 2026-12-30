import type { RequestHandler } from 'express';
import multer, { MulterError } from 'multer';
import { fileRequired, fileTooLarge } from '../application/errors';

// Lee un único archivo del campo `file`. Queda solo en memoria: el original nunca se conserva
export function createExamFileUpload(maxSizeMb: number): RequestHandler {
  const readFile = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSizeMb * 1024 * 1024, files: 1, fields: 0, parts: 1 },
    defParamCharset: 'utf8', // por defecto es latin1 y dañaría tildes y eñes
  }).single('file');

  return (req, res, next) => {
    readFile(req, res, (error: unknown) => {
      if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(fileTooLarge(maxSizeMb, { cause: error }));
      } else if (error || !req.file) {
        // Con memoria como destino, cualquier otro fallo viene del formulario
        next(fileRequired({ cause: error }));
      } else {
        next();
      }
    });
  };
}
