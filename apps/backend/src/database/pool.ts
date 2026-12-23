import { Pool } from 'pg';
import { logger } from '../utils/logger';

let pool: Pool | null = null;

export function initDatabasePool(databaseUrl: string): Pool | null {
  if (!databaseUrl) {
    pool = null;
    return null;
  }
  if (pool) return pool;

  pool = new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  pool.on('error', (err) => {
    logger.error('Unexpected PostgreSQL pool error', { error: err.message });
  });

  return pool;
}

export function getDatabasePool(): Pool | null {
  return pool;
}

export async function checkDatabaseConnection(): Promise<{
  configured: boolean;
  status: 'connected' | 'disconnected' | 'not_configured';
}> {
  if (!pool) {
    return { configured: false, status: 'not_configured' };
  }
  try {
    await pool.query('SELECT 1');
    return { configured: true, status: 'connected' };
  } catch {
    return { configured: true, status: 'disconnected' };
  }
}

export async function closeDatabasePool(): Promise<void> {
  if (!pool) return;
  await pool.end();
  pool = null;
}
