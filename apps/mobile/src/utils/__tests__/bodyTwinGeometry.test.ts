import { twinService } from '../../services';
import { BodyZoneId } from '../../types';
import {
  BODY_TWIN_ASPECT_RATIO,
  computeBodyTwinImageRect,
  getZoneDotPosition,
} from '../bodyTwinGeometry';

// Pruebas unitarias del Gemelo Digital (03 · Salud) para CI selectivo
describe('bodyTwinGeometry', () => {
  it('devuelve rectángulo vacío cuando el contenedor aún no tiene tamaño', () => {
    expect(computeBodyTwinImageRect(0, 500)).toEqual({ width: 0, height: 0, left: 0, top: 0 });
  });

  it('mantiene la proporción exacta 928×1152 centrada dentro del lienzo', () => {
    const rect = computeBodyTwinImageRect(390, 578);
    expect(rect.width / rect.height).toBeCloseTo(BODY_TWIN_ASPECT_RATIO, 4);
    expect(rect.left + rect.width / 2).toBeCloseTo(195, 2);
  });

  it('ubica las 4 zonas en orden anatómico vertical (Corazón < Metabolismo < Riñones < Músculo)', () => {
    const rect = computeBodyTwinImageRect(390, 578);
    const heart = getZoneDotPosition('HEART', rect);
    const metabolism = getZoneDotPosition('METABOLISM', rect);
    const kidneys = getZoneDotPosition('KIDNEYS', rect);
    const muscle = getZoneDotPosition('MUSCLE', rect);

    expect(heart.y).toBeLessThan(metabolism.y);
    expect(metabolism.y).toBeLessThan(kidneys.y);
    expect(kidneys.y).toBeLessThan(muscle.y);
  });
});

describe('twinService.getSummary', () => {
  it('devuelve las 4 zonas oficiales con nota ética y hábitos', async () => {
    const summary = await twinService.getSummary();
    const ids: BodyZoneId[] = summary.zones.map((z) => z.zone);
    expect(ids).toEqual(['HEART', 'METABOLISM', 'KIDNEYS', 'MUSCLE']);
    for (const z of summary.zones) {
      expect(z.ethicalAlert.length).toBeGreaterThan(0);
      expect(z.habits.length).toBeGreaterThan(0);
    }
  });
});
