import { describeError } from '../errors/describeError';

interface ShutdownOptions {
  closeServer: () => Promise<void>;
  closeConnections: Array<() => Promise<void>>;
  timeoutMs: number;
  exit: (code: number) => void;
}

// Primero termina las solicitudes en curso y después cierra PostgreSQL y Redis
export function createShutdown(options: ShutdownOptions): () => Promise<void> {
  let running: Promise<void> | undefined;

  const run = async () => {
    console.info('[server] Cerrando servicio');
    const timer = setTimeout(() => {
      console.error('[server] El cierre tardó demasiado, se fuerza la salida');
      options.exit(1);
    }, options.timeoutMs);

    const results = [
      ...(await Promise.allSettled([options.closeServer()])),
      ...(await Promise.allSettled(options.closeConnections.map((close) => close()))),
    ];
    clearTimeout(timer);

    const failures = results.filter((result) => result.status === 'rejected');
    for (const failure of failures) {
      console.error('[server] Error durante el cierre', describeError(failure.reason));
    }
    options.exit(failures.length > 0 ? 1 : 0);
  };

  return () => (running ??= run());
}
