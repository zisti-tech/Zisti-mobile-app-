import { parseEnv } from '../config/env';
import { initDatabasePool, closeDatabasePool } from './pool';
import { runMigrations } from './migrator';
import { logger } from '../utils/logger';

async function main(): Promise<void> {
  const config = parseEnv(process.env);
  if (!config.databaseUrl) {
    logger.warn('DATABASE_URL is not configured; skipping migrations.');
    process.exit(0);
  }

  const pool = initDatabasePool(config.databaseUrl);
  if (!pool) {
    process.exit(0);
  }

  try {
    const result = await runMigrations(pool);
    logger.info('Migration run completed', {
      appliedCount: result.applied.length,
      skippedCount: result.skipped.length,
    });
  } finally {
    await closeDatabasePool();
  }
}

main().catch((err) => {
  logger.error('Migration failed', {
    error: err instanceof Error ? err.message : 'Unknown error',
  });
  process.exit(1);
});
