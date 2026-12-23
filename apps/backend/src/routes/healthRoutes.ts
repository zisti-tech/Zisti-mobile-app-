import { Router } from 'express';
import type { AppConfig } from '../config/env';
import { getHealthStatus } from '../services/healthService';

export function createHealthRouter(config: AppConfig): Router {
  const router = Router();

  router.get('/health', async (_req, res, next) => {
    try {
      const payload = await getHealthStatus(config);
      res.status(200).json(payload);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
