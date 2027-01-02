import { createHash } from 'node:crypto';
import { z } from 'zod';
import { OptionalRedis } from '../../../shared/cache/OptionalRedis';
import type { TwinCache } from '../application/ports';
import type { TwinZones } from '../domain/bodyZones';
import type { TwinInput } from '../domain/twinInput';
import { twinZonesSchema } from './twinZonesSchema';

const TTL_SECONDS = 24 * 60 * 60;

// Una sola clave por paciente: se puede borrar con su id, sin buscar por patrones
const keyOf = (patientId: string) => `twin:summary:${patientId}`;

const fingerprintOf = (input: TwinInput) =>
  createHash('sha256').update(JSON.stringify(input)).digest('hex');

const cachedTwinSchema = z.object({ fingerprint: z.string(), zones: twinZonesSchema });

interface RedisCommands {
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    options: { expiration: { type: 'EX'; value: number } }
  ): Promise<unknown>;
  del(key: string): Promise<unknown>;
}

// Un resultado solo sirve para los datos que lo produjeron: si cambian, cambia la huella
export class RedisTwinCache implements TwinCache {
  private readonly optional: OptionalRedis;

  constructor(
    private readonly redis: RedisCommands,
    { timeoutMs }: { timeoutMs: number }
  ) {
    this.optional = new OptionalRedis({
      timeoutMs,
      unavailableMessage: '[twin] Caché no disponible, se consulta a ai-rag-api',
    });
  }

  async get(patientId: string, input: TwinInput): Promise<TwinZones | undefined> {
    const cached = parseTwin(await this.optional.attempt(() => this.redis.get(keyOf(patientId))));
    return cached?.fingerprint === fingerprintOf(input) ? cached.zones : undefined;
  }

  async set(patientId: string, input: TwinInput, zones: TwinZones): Promise<void> {
    const value = JSON.stringify({ fingerprint: fingerprintOf(input), zones });
    await this.optional.attempt(() =>
      this.redis.set(keyOf(patientId), value, { expiration: { type: 'EX', value: TTL_SECONDS } })
    );
  }

  async delete(patientId: string): Promise<void> {
    await this.optional.attempt(() => this.redis.del(keyOf(patientId)));
  }
}

function parseTwin(value: string | null | undefined) {
  if (!value) {
    return undefined;
  }
  try {
    return cachedTwinSchema.safeParse(JSON.parse(value)).data;
  } catch {
    return undefined;
  }
}
