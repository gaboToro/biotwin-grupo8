import { z } from 'zod';
import { OptionalRedis } from '../../../shared/cache/OptionalRedis';
import type { RedisCommands } from '../../../shared/cache/RedisCommands';
import type { WeeklyStepsCache } from '../application/ports';
import type { StepsByDate } from '../domain/IActivityRepository';

// Limita cuánto puede durar un dato antiguo si dos escrituras simultáneas se cruzan
const TTL_SECONDS = 300;

// Una sola clave por paciente: se puede borrar con su id, sin buscar por patrones
const keyOf = (patientId: string) => `activity:week:${patientId}`;

const cachedWeekSchema = z.object({
  weekStart: z.string(),
  steps: z.record(z.string(), z.number().int().nonnegative()),
});

export class RedisWeeklyStepsCache implements WeeklyStepsCache {
  private readonly optional: OptionalRedis;
  // Pacientes cuyo valor en Redis quedó antiguo porque falló su actualización
  private readonly outdated = new Set<string>();

  constructor(
    private readonly redis: RedisCommands,
    { timeoutMs }: { timeoutMs: number }
  ) {
    this.optional = new OptionalRedis({
      timeoutMs,
      unavailableMessage: '[activity] Caché no disponible, se usa PostgreSQL',
    });
  }

  async get(patientId: string, weekStart: string): Promise<StepsByDate | undefined> {
    if (this.outdated.has(patientId)) {
      return undefined;
    }
    const week = parseWeek(await this.optional.attempt(() => this.redis.get(keyOf(patientId))));
    return week?.weekStart === weekStart ? week.steps : undefined;
  }

  async set(patientId: string, weekStart: string, steps: StepsByDate): Promise<void> {
    const saved = await this.optional.attempt(() =>
      this.redis.set(keyOf(patientId), JSON.stringify({ weekStart, steps }), {
        expiration: { type: 'EX', value: TTL_SECONDS },
      })
    );
    if (saved === undefined) {
      this.outdated.add(patientId);
    } else {
      this.outdated.delete(patientId);
    }
  }

  // Al eliminar la cuenta: tampoco se conserva su id en memoria
  async delete(patientId: string): Promise<void> {
    this.outdated.delete(patientId);
    await this.optional.attempt(() => this.redis.del(keyOf(patientId)));
  }
}

function parseWeek(value: string | null | undefined) {
  if (!value) {
    return undefined;
  }
  try {
    return cachedWeekSchema.safeParse(JSON.parse(value)).data;
  } catch {
    return undefined;
  }
}
