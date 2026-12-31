import { z } from 'zod';
import { describeError } from '../../../shared/errors/describeError';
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

interface RedisCommands {
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    options: { expiration: { type: 'EX'; value: number } }
  ): Promise<unknown>;
}

export class RedisWeeklyStepsCache implements WeeklyStepsCache {
  private failing = false;
  // Pacientes cuyo valor en Redis quedó antiguo porque falló su actualización
  private readonly outdated = new Set<string>();

  constructor(
    private readonly redis: RedisCommands,
    private readonly options: { timeoutMs: number }
  ) {}

  async get(patientId: string, weekStart: string): Promise<StepsByDate | undefined> {
    if (this.outdated.has(patientId)) {
      return undefined;
    }
    const week = parseWeek(await this.attempt(() => this.redis.get(keyOf(patientId))));
    return week?.weekStart === weekStart ? week.steps : undefined;
  }

  async set(patientId: string, weekStart: string, steps: StepsByDate): Promise<void> {
    const saved = await this.attempt(() =>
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

  // Redis es opcional: si falla o tarda, se sigue sin él y se avisa una vez por caída
  private async attempt<T>(command: () => Promise<T>): Promise<T | undefined> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Redis no respondió a tiempo')), this.options.timeoutMs);
    });
    try {
      const result = await Promise.race([command(), timeout]);
      this.failing = false;
      return result;
    } catch (error) {
      if (!this.failing) {
        this.failing = true;
        console.error('[activity] Caché no disponible, se usa PostgreSQL', describeError(error));
      }
      return undefined;
    } finally {
      clearTimeout(timer);
    }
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
