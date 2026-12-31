// Cálculo puro del delta de pasos pendientes por sincronizar (evita doble conteo)
export function computeUnsyncedSteps(liveStepsAdded: number, lastSyncedLiveSteps: number): number {
  return Math.max(0, Math.round(liveStepsAdded) - Math.round(lastSyncedLiveSteps));
}
