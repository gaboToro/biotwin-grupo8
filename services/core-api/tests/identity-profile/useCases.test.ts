import { LoginUseCase } from '../../src/modules/identity-profile/application/LoginUseCase';
import { RegisterPatientUseCase } from '../../src/modules/identity-profile/application/RegisterPatientUseCase';
import { FakePasswordHasher, InMemoryPatientRepository, registration } from './fakes';

const NOW = new Date('2026-12-29T10:00:00Z');

function setup() {
  const patients = new InMemoryPatientRepository();
  const passwordHasher = new FakePasswordHasher();
  const tokenIssuer = { issue: (userId: string) => `token:${userId}` };
  let nextId = 1;
  const register = new RegisterPatientUseCase({
    patients,
    passwordHasher,
    tokenIssuer,
    now: () => NOW,
    generateId: () => `id-${nextId++}`,
  });
  const login = new LoginUseCase({ patients, passwordHasher, tokenIssuer });
  return { patients, passwordHasher, register, login };
}

describe('RegisterPatientUseCase', () => {
  it('crea la cuenta y devuelve la sesión', async () => {
    const { register, patients } = setup();
    await expect(register.execute(registration)).resolves.toEqual({
      token: 'token:id-1',
      user: {
        id: 'id-1',
        fullName: 'María Castro',
        email: 'maria.castro@salud.ec',
        planTier: 'FREE',
      },
    });
    expect(patients.accounts[0]).toMatchObject({
      passwordHash: 'hashed:Password123!',
      consent: { acceptedAt: NOW, policyVersion: '1.0' },
    });
  });

  it.each([
    ['sin LOPDP', { lopdpAccepted: false }],
    ['nombre corto', { fullName: 'ab' }],
    ['cédula inválida', { nationalId: '123' }],
    ['correo inválido', { email: 'maria' }],
    ['contraseña corta', { password: '1234567' }],
    ['contraseña larga', { password: 'a'.repeat(129) }],
  ])('rechaza %s sin calcular el hash ni guardar', async (_name, override) => {
    const { register, patients, passwordHasher } = setup();
    await expect(register.execute({ ...registration, ...override })).rejects.toMatchObject({
      kind: 'VALIDATION',
    });
    expect(passwordHasher.hash).not.toHaveBeenCalled();
    expect(patients.accounts).toHaveLength(0);
  });

  it('da el mismo error si se repite el correo o la cédula', async () => {
    const { register } = setup();
    await register.execute(registration);
    const conflict = { kind: 'CONFLICT', code: 'ACCOUNT_ALREADY_EXISTS' };
    const sameEmail = register.execute({ ...registration, nationalId: '0912345678' });
    const sameNationalId = register.execute({ ...registration, email: 'otra@salud.ec' });
    await expect(sameEmail).rejects.toMatchObject(conflict);
    await expect(sameNationalId).rejects.toMatchObject(conflict);
    const messages = await Promise.all(
      [sameEmail, sameNationalId].map((attempt) => attempt.catch((error: Error) => error.message))
    );
    expect(messages[0]).toBe(messages[1]);
  });
});

describe('LoginUseCase', () => {
  it.each(['maria.castro@salud.ec', ' MARIA.Castro@salud.ec ', '1724589103'])(
    'inicia sesión con %j',
    async (identifier) => {
      const { register, login } = setup();
      const registered = await register.execute(registration);
      await expect(
        login.execute({ identifier, password: registration.password })
      ).resolves.toEqual(registered);
    }
  );

  it('responde igual con cuenta inexistente y contraseña incorrecta', async () => {
    const { register, login, passwordHasher } = setup();
    await register.execute(registration);
    const attempt = (identifier: string) =>
      login.execute({ identifier, password: 'incorrecta' }).catch((error: unknown) => error);

    const wrongPassword = await attempt(registration.email);
    const unknownAccount = await attempt('nadie@salud.ec');
    expect(wrongPassword).toMatchObject({ kind: 'UNAUTHORIZED', code: 'INVALID_CREDENTIALS' });
    expect(unknownAccount).toEqual(wrongPassword);
    // También se compara un hash si la cuenta no existe, para igualar el tiempo de respuesta
    expect(passwordHasher.verify).toHaveBeenCalledTimes(2);
    expect(passwordHasher.verify).toHaveBeenLastCalledWith('incorrecta', undefined);
  });

  it('rechaza un identificador que no es correo ni cédula', async () => {
    await expect(
      setup().login.execute({ identifier: 'maria', password: 'x' })
    ).rejects.toMatchObject({ kind: 'VALIDATION' });
  });
});
