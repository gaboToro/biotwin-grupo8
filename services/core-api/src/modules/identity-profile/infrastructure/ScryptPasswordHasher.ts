import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { promisify } from 'node:util';
import type { PasswordHasher } from '../application/ports';

const scryptAsync = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);

interface ScryptParams {
  logN: number;
  r: number;
  p: number;
}

// Opción de OWASP con menor memoria: 16 MiB por hash
const PARAMS: ScryptParams = { logN: 14, r: 8, p: 5 };
const SALT_BYTES = 16;
const KEY_BYTES = 32;

const HASH_REGEX = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([\w+/=]+)\$([\w+/=]+)$/;

function deriveKey(password: string, salt: Buffer, { logN, r, p }: ScryptParams, length: number) {
  const N = 2 ** logN;
  // NFKC: una misma contraseña con ñ o tildes puede llegar codificada distinto según el teclado
  return scryptAsync(password.normalize('NFKC'), salt, length, { N, r, p, maxmem: 256 * N * r });
}

function format({ logN, r, p }: ScryptParams, salt: Buffer, key: Buffer): string {
  return `$scrypt$ln=${logN},r=${r},p=${p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

// Mismo costo que un hash real; su resultado siempre se descarta
const DUMMY_HASH = format(PARAMS, randomBytes(SALT_BYTES), randomBytes(KEY_BYTES));

export class ScryptPasswordHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    return format(PARAMS, salt, await deriveKey(password, salt, PARAMS, KEY_BYTES));
  }

  async verify(password: string, hash: string | undefined): Promise<boolean> {
    const [, logN, r, p, salt, key] = HASH_REGEX.exec(hash ?? DUMMY_HASH) ?? [];
    if (!salt || !key) {
      throw new Error('Formato de hash desconocido');
    }
    const expected = Buffer.from(key, 'base64');
    const params = { logN: Number(logN), r: Number(r), p: Number(p) };
    const actual = await deriveKey(password, Buffer.from(salt, 'base64'), params, expected.length);
    return timingSafeEqual(actual, expected) && hash !== undefined;
  }
}
