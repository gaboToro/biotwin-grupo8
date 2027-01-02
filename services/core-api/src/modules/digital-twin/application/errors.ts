import { AppError } from '../../../shared/errors/AppError';

export const twinUnavailable = (options?: ErrorOptions) =>
  new AppError(
    'UNAVAILABLE',
    'TWIN_UNAVAILABLE',
    'No podemos actualizar tu gemelo digital en este momento. Inténtalo de nuevo en unos minutos.',
    options
  );
