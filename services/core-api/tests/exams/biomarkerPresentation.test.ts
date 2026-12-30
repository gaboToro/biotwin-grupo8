import { presentBiomarkers } from '../../src/modules/exams/application/biomarkerPresentation';
import { BiomarkerReading } from '../../src/modules/exams/domain/BiomarkerReading';
import type { BiomarkerCode } from '../../src/modules/exams/domain/biomarkerDefinitions';
import { buildReadings, DOC_09_BIOMARKERS } from './fakes';

const present = (code: BiomarkerCode, value: number | string, unit: string) =>
  presentBiomarkers([BiomarkerReading.create({ code, value, unit })])[0]!;

describe('presentBiomarkers', () => {
  it('devuelve textos, escalas y orden fijos aunque las lecturas lleguen desordenadas', () => {
    const result = presentBiomarkers(buildReadings([...DOC_09_BIOMARKERS].reverse()));
    // toStrictEqual distingue un campo omitido de uno undefined
    expect(result).toStrictEqual([
      {
        code: 'TRIGLYCERIDES',
        name: 'Triglicéridos (grasas)',
        value: 212,
        unit: 'mg/dL',
        targetLabel: 'Meta: menos de 150',
        status: 'HIGH',
        inTarget: false,
        scaleMin: 0,
        scaleTargetMin: 0,
        scaleTargetMax: 150,
        scaleMax: 300,
      },
      {
        code: 'HBA1C',
        name: 'HbA1c (azúcar 3 meses)',
        value: 6.1,
        unit: '%',
        targetLabel: 'Meta: menos de 5.7',
        status: 'ATTENTION',
        inTarget: false,
        scaleMin: 4,
        scaleTargetMin: 4,
        scaleTargetMax: 5.7,
        scaleMax: 8,
      },
      {
        code: 'GLUCOSE',
        name: 'Glucosa en ayunas',
        value: 114,
        unit: 'mg/dL',
        targetLabel: 'Meta: de 70 a 99',
        status: 'ATTENTION',
        inTarget: false,
        scaleMin: 50,
        scaleTargetMin: 70,
        scaleTargetMax: 99,
        scaleMax: 160,
      },
      {
        code: 'BP',
        name: 'Presión arterial',
        value: '118/76',
        unit: 'mmHg',
        targetLabel: 'Meta: de 90/60 a 119/79',
        status: 'OPTIMAL',
        inTarget: true,
      },
      {
        code: 'CREATININE',
        name: 'Creatinina (riñones)',
        value: 0.9,
        unit: 'mg/dL',
        targetLabel: 'Meta: de 0.6 a 1.1',
        status: 'OPTIMAL',
        inTarget: true,
      },
    ]);
  });

  it('solo incluye los biomarcadores que tiene el examen', () => {
    const readings = buildReadings([DOC_09_BIOMARKERS[4]!, DOC_09_BIOMARKERS[2]!]);
    expect(presentBiomarkers(readings).map(({ code }) => code)).toEqual(['GLUCOSE', 'CREATININE']);
  });
});

// Los límites se leen del propio texto: falla si cambia el texto o el umbral de CORE-05, no ambos
describe('Los textos coinciden con la clasificación', () => {
  it.each([
    ['TRIGLYCERIDES', 'mg/dL'],
    ['HBA1C', '%'],
  ] as const)('%s: "menos de X"', (code, unit) => {
    const { targetLabel, scaleTargetMax } = present(code, 1, unit);
    const limit = Number(/^Meta: menos de ([\d.]+)$/.exec(targetLabel)?.[1]);
    expect(present(code, limit - 0.01, unit).inTarget).toBe(true);
    expect(present(code, limit, unit).inTarget).toBe(false);
    expect(scaleTargetMax).toBe(limit);
  });

  it.each([
    ['GLUCOSE', 'mg/dL', 1],
    ['CREATININE', 'mg/dL', 0.1],
  ] as const)('%s: "de X a Y"', (code, unit, step) => {
    const { targetLabel, scaleTargetMin, scaleTargetMax } = present(code, 1, unit);
    const match = /^Meta: de ([\d.]+) a ([\d.]+)$/.exec(targetLabel);
    const [min, max] = [Number(match?.[1]), Number(match?.[2])];
    expect([min - step, min, max, max + step].map((v) => present(code, v, unit).inTarget)).toEqual([
      false,
      true,
      true,
      false,
    ]);
    if (scaleTargetMin !== undefined) {
      expect([scaleTargetMin, scaleTargetMax]).toEqual([min, max]);
    }
  });

  it('BP: "de X/Y a X/Y"', () => {
    const { targetLabel } = present('BP', '100/70', 'mmHg');
    const match = /^Meta: de (\d+)\/(\d+) a (\d+)\/(\d+)$/.exec(targetLabel);
    const [minSys, minDia, maxSys, maxDia] = match!.slice(1).map(Number) as [
      number,
      number,
      number,
      number,
    ];
    const inTarget = (sys: number, dia: number) => present('BP', `${sys}/${dia}`, 'mmHg').inTarget;
    expect([inTarget(minSys, minDia), inTarget(maxSys, maxDia)]).toEqual([true, true]);
    expect([
      inTarget(minSys - 1, minDia),
      inTarget(minSys, minDia - 1),
      inTarget(maxSys + 1, maxDia),
      inTarget(maxSys, maxDia + 1),
    ]).toEqual([false, false, false, false]);
  });
});
