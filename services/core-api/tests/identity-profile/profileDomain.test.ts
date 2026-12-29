import { BodyMetrics } from '../../src/modules/identity-profile/domain/BodyMetrics';
import { ConsentRecord } from '../../src/modules/identity-profile/domain/ConsentRecord';
import { Email } from '../../src/modules/identity-profile/domain/Email';
import { FullName } from '../../src/modules/identity-profile/domain/FullName';
import { NationalId } from '../../src/modules/identity-profile/domain/NationalId';
import { PatientAccount } from '../../src/modules/identity-profile/domain/PatientAccount';

const data = {
  measuredOn: '2026-11-14',
  weightKg: 82.4,
  bodyFatPct: 27.4,
  muscleMassPct: 33.8,
  bmi: 26.8,
};

describe('BodyMetrics', () => {
  it('acepta medidas coherentes, incluidos los límites', () => {
    expect(BodyMetrics.create(data)).toMatchObject(data);
    expect(() => BodyMetrics.create({ ...data, bodyFatPct: 33.3, muscleMassPct: 66.7 })).not.toThrow();
    expect(() => BodyMetrics.create({ ...data, measuredOn: '2028-02-29' })).not.toThrow();
  });

  it.each([
    { weightKg: 0 },
    { weightKg: 500.1 },
    { weightKg: Number.NaN },
    { bodyFatPct: -0.1 },
    { bodyFatPct: 100.1 },
    { muscleMassPct: -1 },
    { bodyFatPct: 60, muscleMassPct: 41 },
    { bmi: 0 },
    { bmi: 151 },
    { measuredOn: '2026-02-30' },
    { measuredOn: '14/11/2026' },
  ])('rechaza %j', (override) => {
    expect(() => BodyMetrics.create({ ...data, ...override })).toThrow(
      expect.objectContaining({ kind: 'VALIDATION' })
    );
  });

  it.each([
    [82.4, 83.6, -1.2],
    [83.6, 82.4, 1.2],
    [82.4, 82.4, 0],
  ])('con %d kg tras %d kg la diferencia es %d', (current, previous, expected) => {
    const metrics = BodyMetrics.create({ ...data, weightKg: current });
    expect(metrics.weightDeltaFrom(BodyMetrics.create({ ...data, weightKg: previous }))).toBe(expected);
  });

  it('sin medición anterior la diferencia es 0', () => {
    expect(BodyMetrics.create(data).weightDeltaFrom(undefined)).toBe(0);
  });
});

describe('Cambios en PatientAccount', () => {
  it('devuelve una cuenta nueva sin modificar la original ni los demás datos', () => {
    const original = PatientAccount.restore({
      id: 'id-1',
      fullName: FullName.create('María Castro'),
      nationalId: NationalId.create('1724589103'),
      email: Email.create('maria.castro@salud.ec'),
      passwordHash: 'hash',
      planTier: 'PLUS',
      consent: ConsentRecord.accept(true, new Date()),
    });
    const updated = original
      .changeFullName(FullName.create('Ana Castro'))
      .changeEmail(Email.create('ana@salud.ec'))
      .changePasswordHash('hash-nuevo');

    expect(updated).toMatchObject({
      id: 'id-1',
      fullName: { value: 'Ana Castro' },
      email: { value: 'ana@salud.ec' },
      passwordHash: 'hash-nuevo',
      planTier: 'PLUS',
    });
    expect(updated.nationalId).toBe(original.nationalId);
    expect(updated.consent).toBe(original.consent);
    expect(original).toMatchObject({ fullName: { value: 'María Castro' }, passwordHash: 'hash' });
  });
});
