import { HealthStatus } from '../types';

export interface MetricStatusBadge {
  label: string;
  symbol: string;
  status: HealthStatus;
}

export function getWeightDeltaLabel(deltaKg: number): string {
  if (deltaKg < 0) return `Bajó ${Math.abs(deltaKg).toFixed(1)} kg`;
  if (deltaKg > 0) return `Subió ${deltaKg.toFixed(1)} kg`;
  return 'Sin cambios';
}

export function getBodyFatStatus(bodyFatPct: number): MetricStatusBadge {
  if (bodyFatPct < 25) return { label: 'Óptimo', symbol: '●', status: 'OPTIMAL' };
  if (bodyFatPct <= 31) return { label: 'Límite', symbol: '▲', status: 'ATTENTION' };
  return { label: 'Alto', symbol: '◆', status: 'HIGH' };
}

export function getMuscleMassStatus(muscleMassPct: number): MetricStatusBadge {
  if (muscleMassPct >= 30) return { label: 'Óptimo', symbol: '●', status: 'OPTIMAL' };
  if (muscleMassPct >= 25) return { label: 'Atención', symbol: '▲', status: 'ATTENTION' };
  return { label: 'Bajo', symbol: '◆', status: 'HIGH' };
}

export function getBmiStatus(bmi: number): MetricStatusBadge {
  if (bmi >= 18.5 && bmi < 25) return { label: 'Óptimo', symbol: '●', status: 'OPTIMAL' };
  if (bmi >= 25 && bmi < 30) return { label: 'Atención', symbol: '▲', status: 'ATTENTION' };
  return { label: 'Alto', symbol: '◆', status: 'HIGH' };
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}
