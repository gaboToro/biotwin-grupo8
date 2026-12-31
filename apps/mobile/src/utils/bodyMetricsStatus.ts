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

// Fecha local YYYY-MM-DD (evita que en Ecuador UTC-5 salte al día siguiente desde las 19:00)
export function getTodayIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
