import { AppError } from '../../../shared/errors/AppError';

export const fileRequired = (options?: ErrorOptions) =>
  new AppError(
    'VALIDATION',
    'FILE_REQUIRED',
    'Selecciona un archivo PDF, JPG o PNG con tu examen.',
    options
  );

export const fileTooLarge = (maxSizeMb: number, options?: ErrorOptions) =>
  new AppError(
    'PAYLOAD_TOO_LARGE',
    'FILE_TOO_LARGE',
    `El archivo supera el máximo de ${maxSizeMb} MB. Elige uno más liviano.`,
    options
  );

export const unsupportedFileType = () =>
  new AppError(
    'UNSUPPORTED_MEDIA_TYPE',
    'UNSUPPORTED_FILE_TYPE',
    'El archivo no es un PDF, JPG o PNG válido. Elige otro archivo.'
  );

export const noBiomarkersFound = () =>
  new AppError(
    'UNPROCESSABLE',
    'NO_BIOMARKERS_FOUND',
    'No encontramos resultados en tu examen. Toma una foto más clara o sube el PDF del laboratorio.'
  );

export const examUnreadable = (options?: ErrorOptions) =>
  new AppError(
    'UNPROCESSABLE',
    'EXAM_UNREADABLE',
    'No pudimos leer bien tu examen. Toma una foto más clara o sube el PDF del laboratorio.',
    options
  );

export const examAnalysisUnavailable = (options?: ErrorOptions) =>
  new AppError(
    'UNAVAILABLE',
    'EXAM_ANALYSIS_UNAVAILABLE',
    'No podemos analizar tu examen en este momento. Inténtalo de nuevo en unos minutos.',
    options
  );

// Igual si no existe o es de otro paciente: no se revela cuál de los dos casos es
export const examNotFound = () =>
  new AppError('NOT_FOUND', 'EXAM_NOT_FOUND', 'No encontramos este examen. Quizá ya lo eliminaste.');
