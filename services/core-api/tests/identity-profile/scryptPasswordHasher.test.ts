import { scryptSync } from 'node:crypto';
import { ScryptPasswordHasher } from '../../src/modules/identity-profile/infrastructure/ScryptPasswordHasher';

jest.setTimeout(30_000);

describe('ScryptPasswordHasher', () => {
  const hasher = new ScryptPasswordHasher();

  it('usa una sal distinta por contraseña y guarda los parámetros', async () => {
    const [first, second] = await Promise.all([hasher.hash('Password123!'), hasher.hash('Password123!')]);
    expect(first).toMatch(/^\$scrypt\$ln=14,r=8,p=5\$[\w+/=]+\$[\w+/=]+$/);
    expect(first).not.toBe(second);
    expect(first).not.toContain('Password123!');
  });

  it('acepta solo la contraseña correcta', async () => {
    const hash = await hasher.hash('Contraseña1');
    await expect(hasher.verify('Contraseña1', hash)).resolves.toBe(true);
    await expect(hasher.verify('contraseña1', hash)).resolves.toBe(false);
    // La misma ñ escrita como n + tilde, según el teclado del teléfono
    await expect(hasher.verify('Contraseña1'.normalize('NFD'), hash)).resolves.toBe(true);
  });

  it('verifica hashes creados con otros parámetros', async () => {
    const salt = Buffer.alloc(16, 1);
    const key = scryptSync('Password123!', salt, 32, { N: 2 ** 10, r: 8, p: 1 });
    const hash = `$scrypt$ln=10,r=8,p=1$${salt.toString('base64')}$${key.toString('base64')}`;
    await expect(hasher.verify('Password123!', hash)).resolves.toBe(true);
  });

  it('sin cuenta tarda lo mismo que con cuenta y siempre rechaza', async () => {
    const hash = await hasher.hash('Password123!');
    const time = async (stored: string | undefined) => {
      const start = performance.now();
      await expect(hasher.verify('otra', stored)).resolves.toBe(false);
      return performance.now() - start;
    };
    const known = await time(hash);
    const unknown = await time(undefined);
    expect(unknown).toBeGreaterThan(known * 0.2);
  });

  it('falla con un hash corrupto en lugar de aceptarlo', async () => {
    await expect(hasher.verify('x', 'texto-plano')).rejects.toThrow();
  });
});
