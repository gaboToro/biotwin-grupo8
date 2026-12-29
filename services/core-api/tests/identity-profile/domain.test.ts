import { ConsentRecord } from '../../src/modules/identity-profile/domain/ConsentRecord';
import { Email } from '../../src/modules/identity-profile/domain/Email';
import { FullName } from '../../src/modules/identity-profile/domain/FullName';
import { NationalId } from '../../src/modules/identity-profile/domain/NationalId';
import { PatientAccount } from '../../src/modules/identity-profile/domain/PatientAccount';

const validationError = expect.objectContaining({ kind: 'VALIDATION', code: 'VALIDATION_ERROR' });

describe('Email', () => {
  it('quita espacios alrededor y pasa a minúsculas', () => {
    expect(Email.create('  Maria.Castro@Salud.EC ').value).toBe('maria.castro@salud.ec');
  });

  it.each(['', 'maria', 'maria@salud', 'a b@salud.ec', 'a\u0000@salud.ec', `${'a'.repeat(250)}@salud.ec`])(
    'rechaza %j',
    (value) => expect(() => Email.create(value)).toThrow(validationError)
  );
});

describe('NationalId', () => {
  it('acepta 10 dígitos sin comprobar el dígito verificador', () => {
    expect(NationalId.create(' 1724589103 ').value).toBe('1724589103');
  });

  it.each(['', '172458910', '17245891033', '172458910a', '١٧٢٤٥٨٩١٠٣'])('rechaza %j', (value) =>
    expect(() => NationalId.create(value)).toThrow(validationError)
  );
});

describe('FullName', () => {
  it('quita espacios alrededor', () => {
    expect(FullName.create(' María Castro ').value).toBe('María Castro');
  });

  it.each(['', '  ab  ', 'a'.repeat(121), 'Mar\u0000ía'])('rechaza %j', (value) =>
    expect(() => FullName.create(value)).toThrow(validationError)
  );
});

describe('ConsentRecord', () => {
  const now = new Date('2026-12-29T10:00:00Z');

  it('guarda la fecha y la versión de la política', () => {
    expect(ConsentRecord.accept(true, now)).toMatchObject({ policyVersion: '1.0', acceptedAt: now });
  });

  it('no existe sin aceptación', () => {
    expect(() => ConsentRecord.accept(false, now)).toThrow(validationError);
  });
});

describe('PatientAccount', () => {
  const data = {
    id: 'id-1',
    fullName: FullName.create('María Castro'),
    nationalId: NationalId.create('1724589103'),
    email: Email.create('maria.castro@salud.ec'),
    passwordHash: 'hash',
    consent: ConsentRecord.accept(true, new Date()),
  };

  it('se crea con plan FREE', () => {
    expect(PatientAccount.register(data).planTier).toBe('FREE');
  });

  it('no puede crearse sin consentimiento', () => {
    const withoutConsent = { ...data, consent: undefined as unknown as ConsentRecord };
    expect(() => PatientAccount.register(withoutConsent)).toThrow(validationError);
  });

  it('se reconstruye conservando su plan', () => {
    expect(PatientAccount.restore({ ...data, planTier: 'PLUS' }).planTier).toBe('PLUS');
  });
});
