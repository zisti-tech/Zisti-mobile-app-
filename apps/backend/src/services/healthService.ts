import type { AppConfig } from '../config/env';
import { checkDatabaseConnection } from '../database/pool';

export interface HealthResponse {
  success: true;
  status: 'ok' | 'degraded';
  service: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  database: {
    configured: boolean;
    status: 'connected' | 'disconnected' | 'not_configured';
  };
}

export async function getHealthStatus(config: AppConfig): Promise<HealthResponse> {
  const db = await checkDatabaseConnection();
  const isDegraded = db.configured && db.status === 'disconnected';

  return {
    success: true,
    status: isDegraded ? 'degraded' : 'ok',
    service: 'zisti-backend',
    environment: config.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: db,
  };
}
