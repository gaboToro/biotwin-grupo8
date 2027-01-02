import type { BodyZoneSummary, TwinZones } from '../../src/modules/digital-twin/domain/bodyZones';
import type { TwinReading } from '../../src/modules/digital-twin/domain/twinInput';

export const NOW = new Date('2026-11-15T15:00:00Z');

const zone = (id: BodyZoneSummary['zone'], label: string): BodyZoneSummary => ({
  zone: id,
  label,
  status: 'OPTIMAL',
  summary: `Resumen de ${label}`,
  habits: [{ title: 'Camina', detail: '20 minutos al día' }],
  ethicalAlert: 'Esto no reemplaza a tu médico.',
  requiresDoctor: false,
});

// Lo que devuelve ai-rag-api: siempre las 4 zonas
export function allZones(
  changes: Partial<Record<BodyZoneSummary['zone'], Partial<BodyZoneSummary>>> = {}
): TwinZones {
  return [
    zone('HEART', 'Corazón'),
    zone('METABOLISM', 'Metabolismo'),
    zone('KIDNEYS', 'Riñones'),
    zone('MUSCLE', 'Músculo'),
  ].map((item) => ({ ...item, ...changes[item.zone] }));
}

const UNITS = { GLUCOSE: 'mg/dL', HBA1C: '%', TRIGLYCERIDES: 'mg/dL', CREATININE: 'mg/dL', BP: 'mmHg' };

export const reading = (
  code: TwinReading['code'],
  value: number | string,
  measuredAt = '2026-11-14T15:00:00Z'
): TwinReading => ({ code, value, unit: UNITS[code], measuredAt: new Date(measuredAt) });

// Doble de Redis en memoria
export class FakeRedis {
  readonly values = new Map<string, string>();
  readonly get = jest.fn(async (key: string) => this.values.get(key) ?? null);
  readonly set = jest.fn(async (key: string, value: string, _options: object) => {
    this.values.set(key, value);
  });
  readonly del = jest.fn(async (key: string) => Number(this.values.delete(key)));
}
