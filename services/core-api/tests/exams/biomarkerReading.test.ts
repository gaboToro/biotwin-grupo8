import { BiomarkerReading } from '../../src/modules/exams/domain/BiomarkerReading';
import type { BiomarkerCode } from '../../src/modules/exams/domain/biomarkerDefinitions';
import { InvalidExamDataError } from '../../src/modules/exams/domain/errors';

const UNITS: Record<BiomarkerCode, string> = {
  GLUCOSE: 'mg/dL',
  HBA1C: '%',
  TRIGLYCERIDES: 'mg/dL',
  CREATININE: 'mg/dL',
  BP: 'mmHg',
};

const read = (code: BiomarkerCode, value: number | string, unit = UNITS[code]) =>
  BiomarkerReading.create({ code, value, unit });

// Valores esperados escritos a mano a partir de DOC-05, sin usar la tabla del dominio.
// (provisional) = valor bajo que DOC-05 no define; coincide con ai-rag-api
describe('Clasificación de biomarcadores (DOC-05)', () => {
  it.each([
    ['GLUCOSE', 40, 'HIGH'], // (provisional)
    ['GLUCOSE', 69.9, 'HIGH'], // (provisional)
    ['GLUCOSE', 70, 'OPTIMAL'],
    ['GLUCOSE', 99, 'OPTIMAL'],
    ['GLUCOSE', 99.5, 'OPTIMAL'],
    ['GLUCOSE', 99.9, 'OPTIMAL'],
    ['GLUCOSE', 100, 'ATTENTION'],
    ['GLUCOSE', 125, 'ATTENTION'],
    ['GLUCOSE', 125.9, 'ATTENTION'],
    ['GLUCOSE', 126, 'HIGH'],

    ['HBA1C', 5.6, 'OPTIMAL'],
    ['HBA1C', 5.69, 'OPTIMAL'],
    ['HBA1C', 5.7, 'ATTENTION'],
    ['HBA1C', 6.4, 'ATTENTION'],
    ['HBA1C', 6.49, 'ATTENTION'],
    ['HBA1C', 6.5, 'HIGH'],

    ['TRIGLYCERIDES', 149, 'OPTIMAL'],
    ['TRIGLYCERIDES', 149.9, 'OPTIMAL'],
    ['TRIGLYCERIDES', 150, 'ATTENTION'],
    ['TRIGLYCERIDES', 199, 'ATTENTION'],
    ['TRIGLYCERIDES', 199.9, 'ATTENTION'],
    ['TRIGLYCERIDES', 200, 'HIGH'],

    ['CREATININE', 0.49, 'HIGH'], // (provisional)
    ['CREATININE', 0.5, 'ATTENTION'], // (provisional)
    ['CREATININE', 0.59, 'ATTENTION'], // (provisional)
    ['CREATININE', 0.6, 'OPTIMAL'],
    ['CREATININE', 1.1, 'OPTIMAL'],
    ['CREATININE', 1.11, 'ATTENTION'],
    ['CREATININE', 1.3, 'ATTENTION'],
    ['CREATININE', 1.31, 'HIGH'],

    ['BP', '119/79', 'OPTIMAL'],
    ['BP', '120/78', 'ATTENTION'],
    ['BP', '118/80', 'ATTENTION'],
    ['BP', '139/89', 'ATTENTION'],
    ['BP', '140/85', 'HIGH'],
    ['BP', '130/90', 'HIGH'],
    ['BP', '90/60', 'OPTIMAL'], // (provisional)
    ['BP', '89/60', 'HIGH'], // (provisional)
    ['BP', '90/59', 'HIGH'], // (provisional)
    ['BP', '125/59', 'HIGH'], // (provisional)
  ] as const)('%s %s es %s', (code, value, expected) => {
    const reading = read(code, value);
    expect(reading.status).toBe(expected);
    expect(reading.inTarget).toBe(expected === 'OPTIMAL');
  });
});

describe('BiomarkerReading', () => {
  it('conserva el valor y la unidad', () => {
    expect(read('HBA1C', 6.1)).toMatchObject({ code: 'HBA1C', value: 6.1, unit: '%' });
  });

  it('guarda la presión separada y puede volver a su formato', () => {
    const reading = read('BP', '118/76');
    expect(reading.bloodPressure).toEqual({ systolic: 118, diastolic: 76 });
    expect(reading.value).toBe('118/76');
    expect(read('GLUCOSE', 90).bloodPressure).toBeUndefined();
  });

  it.each([
    ['glucosa en mmol/L', 'GLUCOSE', 5.5, 'mmol/L'],
    ['unidad con otra escritura', 'GLUCOSE', 90, 'mg/dl'],
    ['unidad vacía', 'HBA1C', 5.5, ''],
    ['cero', 'GLUCOSE', 0, 'mg/dL'],
    ['negativo', 'TRIGLYCERIDES', -150, 'mg/dL'],
    ['NaN', 'CREATININE', Number.NaN, 'mg/dL'],
    ['infinito', 'HBA1C', Number.POSITIVE_INFINITY, '%'],
    ['texto donde va un número', 'GLUCOSE', '90', 'mg/dL'],
    ['número donde va la presión', 'BP', 118, 'mmHg'],
    ['presión sin diastólica', 'BP', '118', 'mmHg'],
    ['presión invertida', 'BP', '76/118', 'mmHg'],
    ['presión con valores iguales', 'BP', '100/100', 'mmHg'],
    ['presión con letras', 'BP', 'abc/80', 'mmHg'],
    ['presión con diastólica cero', 'BP', '118/00', 'mmHg'],
    ['presión con tres partes', 'BP', '118/76/50', 'mmHg'],
    ['presión con salto de línea', 'BP', '118/76\n', 'mmHg'],
  ] as const)('rechaza %s', (_name, code, value, unit) => {
    expect(() => read(code, value, unit)).toThrow(InvalidExamDataError);
  });

  it.each(['CHOLESTEROL', 'toString', '__proto__'])('rechaza el código desconocido %s', (code) => {
    expect(() =>
      BiomarkerReading.create({ code: code as BiomarkerCode, value: 100, unit: 'mg/dL' })
    ).toThrow(InvalidExamDataError);
  });

  it('el error no incluye el valor clínico', () => {
    expect(() => read('GLUCOSE', -98765)).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('98765') })
    );
    expect(() => read('BP', '76/118')).toThrow(
      expect.objectContaining({ message: expect.not.stringMatching(/76|118/) })
    );
  });
});
