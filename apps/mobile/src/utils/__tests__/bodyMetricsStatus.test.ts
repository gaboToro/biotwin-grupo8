import {
  getBmiStatus,
  getBodyFatStatus,
  getMuscleMassStatus,
  getTodayIsoDate,
  getWeightDeltaLabel,
} from '../bodyMetricsStatus';

// Pruebas puras de estados dinámicos de medidas corporales (06A Perfil)
describe('bodyMetricsStatus', () => {
  it('formatea correctamente la variación de peso', () => {
    expect(getWeightDeltaLabel(-1.2)).toBe('Bajó 1.2 kg');
    expect(getWeightDeltaLabel(0.8)).toBe('Subió 0.8 kg');
    expect(getWeightDeltaLabel(0)).toBe('Sin cambios');
  });

  it('clasifica grasa corporal, masa muscular e IMC dinámicamente', () => {
    expect(getBodyFatStatus(22).label).toBe('Óptimo');
    expect(getBodyFatStatus(27.4).label).toBe('Límite');
    expect(getMuscleMassStatus(33.8).label).toBe('Óptimo');
    expect(getBmiStatus(26.8).label).toBe('Atención');
    expect(getBmiStatus(22).label).toBe('Óptimo');
  });

  it('genera la fecha local en formato ISO YYYY-MM-DD sin saltar a UTC', () => {
    expect(getTodayIsoDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const lateLocal = new Date(2026, 10, 14, 23, 30, 0); // 14 nov 2026 23:30 hora local
    expect(getTodayIsoDate(lateLocal)).toBe('2026-11-14');
  });
});
