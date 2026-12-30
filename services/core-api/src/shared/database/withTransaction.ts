import type { Pool, PoolClient } from 'pg';

// Confirma si `work` termina bien; si falla, revierte todo y propaga el error
export async function withTransaction(
  pool: Pool,
  work: (client: PoolClient) => Promise<void>
): Promise<void> {
  const client = await pool.connect();
  let connectionError: Error | undefined;
  try {
    await client.query('BEGIN');
    await work(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch((rollbackError: Error) => {
      connectionError = rollbackError;
    });
    throw error;
  } finally {
    // Si falló el ROLLBACK, la conexión se descarta en lugar de volver al pool
    client.release(connectionError);
  }
}
