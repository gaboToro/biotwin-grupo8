import { createClient } from 'redis';
import { describeError } from '../errors/describeError';

export type RedisClient = ReturnType<typeof createRedisClient>;

export function createRedisClient(url: string) {
  const client = createClient({
    url,
    // Con Redis caído, los comandos fallan de inmediato en lugar de acumularse
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 2_000,
      reconnectStrategy: (retries) => Math.min(200 * 2 ** Math.min(retries, 5), 5_000),
    },
  });

  // Se emite un error por reintento; solo se registra el primero de cada caída
  let failing = false;
  client.on('error', (error) => {
    if (!failing) {
      failing = true;
      console.error('[redis] Sin conexión, reintentando', describeError(error));
    }
  });
  client.on('ready', () => {
    failing = false;
    console.info('[redis] Conectado');
  });
  return client;
}

// No se espera: el servicio arranca aunque Redis no esté disponible
export function connectRedis(client: RedisClient): void {
  client.connect().catch((error: unknown) => {
    console.error('[redis] Conexión cancelada', describeError(error));
  });
}

export async function pingRedis(client: RedisClient): Promise<void> {
  await client.ping();
}

export async function closeRedis(client: RedisClient): Promise<void> {
  if (client.isReady) {
    await client.close();
  } else if (client.isOpen) {
    client.destroy();
  }
}
