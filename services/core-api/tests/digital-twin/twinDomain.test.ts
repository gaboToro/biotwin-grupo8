import { buildTwinInput } from '../../src/modules/digital-twin/domain/twinInput';
import { selectVisibleZones } from '../../src/modules/digital-twin/domain/visibleZones';
import { allZones, reading } from './twinFakes';

describe('buildTwinInput', () => {
  it('toma la lectura más reciente de cada código entre varios exámenes', () => {
    const input = buildTwinInput(
      [
        reading('GLUCOSE', 109, '2026-03-01T15:00:00Z'),
        reading('GLUCOSE', 114, '2026-11-14T15:00:00Z'),
        reading('BP', '118/76', '2026-03-01T15:00:00Z'),
      ],
      {}
    );
    expect(input).toEqual({
      avgDailySteps: 0,
      currentBiomarkers: [
        { code: 'BP', value: '118/76', unit: 'mmHg' },
        { code: 'GLUCOSE', value: 114, unit: 'mg/dL' },
      ],
      history: [],
    });
  });

  it('el historial tiene la última lectura de cada año anterior al de la actual', () => {
    const { currentBiomarkers, history } = buildTwinInput(
      [
        reading('GLUCOSE', 114, '2026-11-14T15:00:00Z'),
        reading('GLUCOSE', 112, '2026-02-01T15:00:00Z'),
        reading('GLUCOSE', 109, '2025-10-01T15:00:00Z'),
        reading('GLUCOSE', 105, '2025-01-01T15:00:00Z'),
        reading('GLUCOSE', 100, '2024-06-01T15:00:00Z'),
        // Su lectura actual es de 2025: no se compara con la de glucosa
        reading('HBA1C', 5.6, '2025-06-01T15:00:00Z'),
        reading('HBA1C', 5.4, '2024-06-01T15:00:00Z'),
      ],
      {}
    );
    expect(currentBiomarkers.map(({ value }) => value)).toEqual([114, 5.6]);
    expect(history).toEqual([
      { year: 2024, code: 'GLUCOSE', value: 100 },
      { year: 2025, code: 'GLUCOSE', value: 109 },
      { year: 2024, code: 'HBA1C', value: 5.4 },
    ]);
  });

  it('usa el año de Ecuador', () => {
    const { history } = buildTwinInput(
      [
        reading('GLUCOSE', 114, '2026-06-01T15:00:00Z'),
        reading('GLUCOSE', 109, '2026-01-01T04:59:00Z'), // aún 31 de diciembre de 2025
      ],
      {}
    );
    expect(history).toEqual([{ year: 2025, code: 'GLUCOSE', value: 109 }]);
  });

  it.each([
    [{}, 0],
    [{ '2026-11-10': 0 }, 0],
    [{ '2026-11-10': 5000, '2026-11-12': 8001 }, 6501],
  ])('promedia solo los días registrados: %j', (steps, expected) => {
    expect(buildTwinInput([], steps).avgDailySteps).toBe(expected);
  });

  it('el orden de las lecturas no cambia el resultado', () => {
    const readings = [
      reading('GLUCOSE', 114),
      reading('BP', '118/76'),
      reading('GLUCOSE', 109, '2025-10-01T15:00:00Z'),
      reading('GLUCOSE', 100, '2024-10-01T15:00:00Z'),
    ];
    expect(JSON.stringify(buildTwinInput([...readings].reverse(), {}))).toBe(
      JSON.stringify(buildTwinInput(readings, {}))
    );
  });
});

describe('selectVisibleZones', () => {
  const visible = (
    codes: Parameters<typeof selectVisibleZones>[1]['codes'],
    hasSteps = false,
    zones = allZones()
  ) => selectVisibleZones(zones, { codes, hasSteps }).map(({ zone }) => zone);

  it.each([
    [['BP'], false, ['HEART']],
    [['GLUCOSE'], false, ['METABOLISM']],
    [['HBA1C'], false, ['METABOLISM']],
    [['CREATININE'], false, ['KIDNEYS']],
    [['TRIGLYCERIDES'], false, []],
    [[], true, ['MUSCLE']],
    [['BP', 'GLUCOSE', 'CREATININE'], true, ['HEART', 'METABOLISM', 'KIDNEYS', 'MUSCLE']],
  ] as const)('con %j y pasos=%s muestra %j', (codes, hasSteps, expected) => {
    expect(visible(codes, hasSteps)).toEqual(expected);
  });

  it.each([{ status: 'ATTENTION' }, { status: 'HIGH' }, { requiresDoctor: true }] as const)(
    'nunca oculta una alerta: %j',
    (alert) => {
      const zones = allZones({ HEART: alert, KIDNEYS: alert });
      expect(visible(['TRIGLYCERIDES'], false, zones)).toEqual(['HEART', 'KIDNEYS']);
    }
  );

  it('sin pasos registrados, MUSCLE se omite aunque la IA pida atención', () => {
    expect(visible([], false, allZones({ MUSCLE: { status: 'ATTENTION' } }))).toEqual([]);
  });
});
