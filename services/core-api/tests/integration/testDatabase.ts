import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { Client } from 'pg';
import { loadDatabaseUrl } from '../../src/shared/config/env';

const PROJECT_DIR = path.resolve(__dirname, '../..');

// Estas pruebas borran datos: solo se permite una base cuyo nombre termine en _test
export function assertTestDatabase(databaseUrl: string): string {
  if (!new URL(databaseUrl).pathname.endsWith('_test')) {
    throw new Error('Las pruebas de integración solo usan bases cuyo nombre termine en _test');
  }
  return databaseUrl;
}

// TEST_DATABASE_URL si está definida; si no, la base de .env con el sufijo _test
export function getTestDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) {
    return assertTestDatabase(process.env.TEST_DATABASE_URL);
  }
  const url = new URL(loadDatabaseUrl());
  if (!url.pathname.endsWith('_test')) {
    url.pathname += '_test';
  }
  return assertTestDatabase(url.toString());
}

export async function createTestDatabase(): Promise<void> {
  const url = new URL(getTestDatabaseUrl());
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';
  const client = new Client({ connectionString: url.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (rowCount === 0) {
      await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
    }
  } finally {
    await client.end();
  }
}

// Ejecuta el mismo script que npm run migrate:*, apuntando a la base de pruebas
export function migrate(direction: 'up' | 'down'): void {
  execFileSync(process.execPath, ['--import', 'tsx', 'src/shared/database/migrate.ts', direction], {
    cwd: PROJECT_DIR,
    env: { ...process.env, DATABASE_URL: getTestDatabaseUrl() },
    stdio: 'pipe',
  });
}
