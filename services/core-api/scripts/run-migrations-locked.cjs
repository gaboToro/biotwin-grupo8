'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { Client } = require('pg');

// Bloqueo consultivo compartido para evitar carreras si arrancan 2+ réplicas en HA (ADR-05)
const MIGRATION_ADVISORY_LOCK_ID = 84192001;
const MAX_CONNECT_ATTEMPTS = Number.parseInt(process.env.MIGRATE_MAX_RETRIES || '5', 10);
const RETRY_DELAY_MS = 2000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function connectWithRetry(connectionString) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_CONNECT_ATTEMPTS; attempt += 1) {
    const client = new Client({ connectionString });
    try {
      await client.connect();
      return client;
    } catch (error) {
      lastError = error;
      try {
        await client.end();
      } catch {
        // Ignora errores de cierre al reintentar
      }
      const code = error && error.code ? error.code : 'UNKNOWN';
      console.warn(
        `[core-api][bootstrap] PostgreSQL no disponible (intento ${attempt}/${MAX_CONNECT_ATTEMPTS}, código=${code}).`
      );
      if (attempt < MAX_CONNECT_ATTEMPTS) {
        await sleep(RETRY_DELAY_MS);
      }
    }
  }
  throw lastError;
}

async function main() {
  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  if (!databaseUrl) {
    console.error('[core-api][bootstrap] DATABASE_URL es obligatoria para ejecutar migraciones.');
    process.exit(1);
  }

  const client = await connectWithRetry(databaseUrl);
  let locked = false;
  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_ADVISORY_LOCK_ID]);
    locked = true;

    const migrateScript = path.resolve(__dirname, '../dist/shared/database/migrate.js');
    const result = spawnSync(process.execPath, [migrateScript, 'up'], {
      stdio: 'inherit',
      env: process.env,
    });

    if (result.error) {
      throw result.error;
    }
    if (result.status !== 0) {
      process.exitCode = result.status || 1;
    }
  } finally {
    if (locked) {
      try {
        await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_ADVISORY_LOCK_ID]);
      } catch {
        // Al cerrar la sesión PostgreSQL libera el bloqueo consultivo automáticamente
      }
    }
    await client.end();
  }
}

main().catch((error) => {
  const code = error && error.code ? error.code : error && error.message ? error.message : 'ERROR';
  console.error(`[core-api][bootstrap] Error ejecutando migraciones automáticas: ${code}`);
  process.exit(1);
});
