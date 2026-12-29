import path from 'node:path';
import { ConfigError, loadDatabaseUrl } from '../config/env';

// Tabla de control propia: ai-rag-api comparte la base de datos y gestiona la suya
const MIGRATIONS_TABLE = 'core_api_migrations';
const MIGRATIONS_DIR = path.resolve(__dirname, '../../../migrations');

async function migrate(direction: string | undefined): Promise<void> {
  if (direction !== 'up' && direction !== 'down') {
    throw new ConfigError('Uso: migrate <up|down>');
  }
  const databaseUrl = loadDatabaseUrl();
  // node-pg-migrate se publica solo como ESM
  const { runner } = await import('node-pg-migrate');
  // `up` aplica todas las pendientes; `down` revierte solo la última
  const applied = await runner({
    databaseUrl,
    dir: MIGRATIONS_DIR,
    migrationsTable: MIGRATIONS_TABLE,
    direction,
    singleTransaction: true,
    verbose: false,
  });
  const names = applied.map((migration) => migration.name).join(', ');
  console.info(`[migrate] ${direction}: ${names || 'sin migraciones pendientes'}`);
}

migrate(process.argv[2]).catch((error: unknown) => {
  // Herramienta de desarrollo: aquí sí interesa el mensaje de PostgreSQL
  const { message, code } = error as NodeJS.ErrnoException;
  console.error(error instanceof ConfigError ? message : `[migrate] Error: ${message || code}`);
  process.exitCode = 1;
});
