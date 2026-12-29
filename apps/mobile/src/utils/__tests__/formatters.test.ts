import { clampPercentage, formatFileSize, formatSpanishDate } from '../formatters';

// Pruebas unitarias puras de formato para tamaños de archivo, fechas y escalas médicas
describe('formatFileSize', () => {
  it('formatea bytes, KB y MB correctamente', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(840 * 1024)).toBe('840 KB');
    expect(formatFileSize(1.2 * 1024 * 1024)).toBe('1.2 MB');
  });
});

describe('formatSpanishDate', () => {
  it('convierte una fecha ISO a formato legible en español', () => {
    expect(formatSpanishDate('2026-11-14T10:30:00Z')).toBe('14 nov 2026');
  });
});

describe('clampPercentage', () => {
  it('calcula y limita el porcentaje dentro de 0 a 100', () => {
    expect(clampPercentage(150, 0, 300)).toBe(50);
    expect(clampPercentage(-10, 0, 300)).toBe(0);
    expect(clampPercentage(500, 0, 300)).toBe(100);
  });
});
