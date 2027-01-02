import { ApiError } from '../../services/api/apiError';
import { DigitalTwinSummaryResponse } from '../../types';
import {
  getHealthTwinErrorMessage,
  resolveHealthTwinViewState,
} from '../healthTwinState';

const sampleTwin: DigitalTwinSummaryResponse = {
  lastUpdated: '2026-11-14',
  clinicSourceLabel: 'Laboratorio ejemplo',
  zones: [
    {
      zone: 'HEART',
      label: 'Corazón',
      status: 'OPTIMAL',
      summary: 'Presión dentro del rango esperado.',
      habits: [],
      ethicalAlert: 'Orientación preventiva.',
      requiresDoctor: false,
    },
  ],
};

describe('healthTwinState', () => {
  test('devuelve loading cuando aún no hay datos ni error', () => {
    expect(resolveHealthTwinViewState(null, null)).toBe('loading');
  });

  test('devuelve error cuando existe un fallo de red o API', () => {
    const err = new ApiError('No encontramos lo que buscas.', 404);
    expect(resolveHealthTwinViewState(null, err)).toBe('error');
  });

  test('devuelve empty cuando la API responde sin zonas evaluadas', () => {
    const emptyTwin: DigitalTwinSummaryResponse = {
      ...sampleTwin,
      zones: [],
    };
    expect(resolveHealthTwinViewState(emptyTwin, null)).toBe('empty');
  });

  test('devuelve ready cuando existen zonas del gemelo digital', () => {
    expect(resolveHealthTwinViewState(sampleTwin, null)).toBe('ready');
  });

  test('traduce un 404 en un mensaje amigable sobre exámenes faltantes', () => {
    const err = new ApiError('No encontramos lo que buscas.', 404);
    expect(getHealthTwinErrorMessage(err)).toContain('resumen de salud');
  });

  test('conserva el mensaje del backend para otros errores HTTP', () => {
    const err = new ApiError('Servicio temporalmente ocupado.', 503);
    expect(getHealthTwinErrorMessage(err)).toBe('Servicio temporalmente ocupado.');
  });

  test('devuelve mensaje genérico ante errores inesperados de red', () => {
    expect(getHealthTwinErrorMessage(new Error('Network request failed'))).toContain(
      'Revisa tu conexión'
    );
  });
});
