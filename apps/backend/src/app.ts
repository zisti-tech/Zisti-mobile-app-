import express, { Express } from 'express';
import helmet from 'helmet';
import type { AppConfig } from './config/env';
import { createCorsMiddleware } from './middleware/cors';
import { requestLogger } from './middleware/requestLogger';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler';
import { createHealthRouter } from './routes/healthRoutes';
import { createApiV1Router } from './routes';

export function createApp(config: AppConfig): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(createCorsMiddleware(config));
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  app.use(createHealthRouter(config));
  app.use('/api/v1', createApiV1Router(config));

  app.use(notFoundHandler);
  app.use(createErrorHandler(config.nodeEnv));

  return app;
}
