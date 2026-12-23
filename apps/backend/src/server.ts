import { parseEnv } from './config/env';
import { createApp } from './app';
import { closeDatabasePool, initDatabasePool } from './database/pool';
import { logger } from './utils/logger';

async function bootstrap(): Promise<void> {
  const config = parseEnv(process.env);
  initDatabasePool(config.databaseUrl);

  const app = createApp(config);
  const server = app.listen(config.port, () => {
    logger.info('Zisti backend listening', {
      port: config.port,
      environment: config.nodeEnv,
      databaseConfigured: Boolean(config.databaseUrl),
    });
  });

  const shutdown = async (signal: string) => {
    logger.info('Shutting down Zisti backend', { signal });
    server.close(async () => {
      await closeDatabasePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start Zisti backend', {
    error: err instanceof Error ? err.message : 'Unknown error',
  });
  process.exit(1);
});
