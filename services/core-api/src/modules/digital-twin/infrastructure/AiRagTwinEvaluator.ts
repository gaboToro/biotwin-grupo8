import { z } from 'zod';
import { describeError } from '../../../shared/errors/describeError';
import { twinUnavailable } from '../application/errors';
import type { TwinEvaluator } from '../application/ports';
import type { TwinZones } from '../domain/bodyZones';
import type { TwinInput } from '../domain/twinInput';
import { twinZonesSchema } from './twinZonesSchema';

const responseSchema = z.object({ zones: twinZonesSchema });

interface AiRagOptions {
  baseUrl: string;
  timeoutMs: number;
}

export class AiRagTwinEvaluator implements TwinEvaluator {
  private readonly url: string;

  constructor(private readonly options: AiRagOptions) {
    this.url = `${options.baseUrl.replace(/\/+$/, '')}/internal/evaluate-twin`;
  }

  async evaluate(input: TwinInput): Promise<TwinZones> {
    let status: number | undefined;
    try {
      const response = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        redirect: 'error',
        // También limita la lectura de la respuesta
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
      status = response.status;
      if (status === 200) {
        return responseSchema.parse(await response.json()).zones;
      }
      // Sin leer el cuerpo: el 422 repite los valores del paciente
      await response.body?.cancel();
    } catch (error) {
      throw unavailable(status, error);
    }
    throw unavailable(status);
  }
}

function unavailable(status: number | undefined, error?: unknown) {
  // fetch guarda en `cause` el motivo real, como ECONNREFUSED
  const cause = error instanceof Error ? (error.cause ?? error) : undefined;
  console.error('[twin] ai-rag-api no disponible', { status, ...(cause ? describeError(cause) : {}) });
  return twinUnavailable({ cause: error });
}
