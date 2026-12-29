import { Pool } from 'pg';
import { describeError } from '../errors/describeError';

// Las consultas deben usar siempre parámetros: pool.query('... WHERE id = $1', [id])
export function createPool(connectionString: string): Pool {
  const pool = new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 2_000,
    query_timeout: 10_000,
  });
  // Sin este listener, perder una conexión inactiva terminaría el proceso
  pool.on('error', (error) => {
    console.error('[postgres] Conexión inactiva perdida', describeError(error));
  });
  return pool;
}

export async function pingPostgres(pool: Pool): Promise<void> {
  await pool.query('SELECT 1');
}
