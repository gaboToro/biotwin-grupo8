import { validateLoginForm, validateRegisterForm } from '../authValidation';

// Pruebas unitarias puras de validación para 01A (Login) y 01B (Registro LOPDP)
describe('validateLoginForm', () => {
  it('acepta correo válido y contraseña >= 6 caracteres', () => {
    expect(validateLoginForm('maria.castro@salud.ec', '123456')).toEqual({});
  });

  it('acepta cédula ecuatoriana de 10 dígitos', () => {
    expect(validateLoginForm('1724589103', 'clave123')).toEqual({});
  });

  it('rechaza identificador inválido y contraseña corta', () => {
    const errors = validateLoginForm('no-es-correo', '123');
    expect(errors.identifier).toBeDefined();
    expect(errors.password).toBeDefined();
  });
});

describe('validateRegisterForm', () => {
  const validInput = {
    fullName: 'María Castro',
    nationalId: '1724589103',
    email: 'maria.castro@salud.ec',
    password: 'Password123',
    lopdpAccepted: true,
  };

  it('acepta un registro completo válido con LOPDP aceptado', () => {
    expect(validateRegisterForm(validInput)).toEqual({});
  });

  it('exige cédula de exactamente 10 dígitos', () => {
    const errors = validateRegisterForm({ ...validInput, nationalId: '12345' });
    expect(errors.nationalId).toBeDefined();
  });

  it('exige aceptar el consentimiento LOPDP', () => {
    const errors = validateRegisterForm({ ...validInput, lopdpAccepted: false });
    expect(errors.lopdpAccepted).toBeDefined();
  });
});
