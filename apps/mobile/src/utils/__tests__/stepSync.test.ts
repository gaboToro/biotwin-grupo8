import { computeUnsyncedSteps } from '../stepSync';

// Pruebas unitarias del cálculo de delta para evitar doble conteo de pasos en PlanScreen
describe('computeUnsyncedSteps', () => {
  it('devuelve únicamente los pasos nuevos pendientes de enviar', () => {
    expect(computeUnsyncedSteps(25, 0)).toBe(25);
    expect(computeUnsyncedSteps(40, 25)).toBe(15);
  });

  it('devuelve 0 cuando ya se sincronizó el acumulado o si es menor', () => {
    expect(computeUnsyncedSteps(40, 40)).toBe(0);
    expect(computeUnsyncedSteps(10, 25)).toBe(0);
  });
});
