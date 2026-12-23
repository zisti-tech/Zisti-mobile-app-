import cors, { CorsOptions } from 'cors';
import type { AppConfig } from '../config/env';
import { AppError } from '../types/errors';

export function buildCorsOptions(config: AppConfig): CorsOptions {
  const allowedOrigins = new Set(config.corsOrigins);

  return {
    origin: (origin, callback) => {
      // Allow native mobile / curl requests without an Origin header
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(
        new AppError(403, 'CORS_ORIGIN_DENIED', 'Origin is not permitted by CORS policy.')
      );
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  };
}

export function createCorsMiddleware(config: AppConfig) {
  return cors(buildCorsOptions(config));
}
