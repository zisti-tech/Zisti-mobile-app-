import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import { createPartnerAuthMiddleware } from '../middleware/partnerAuthMiddleware';
import type {
  EarningsPeriod,
  PartnerEarningsService,
} from '../modules/partnerEarnings/partnerEarningsService';
import type { PartnerAuthRepository } from '../repositories/partnerAuthRepository';
import { AppError } from '../types/errors';

const PeriodQuerySchema = z.object({
  period: z.enum(['TODAY', 'WEEK', 'MONTH']).default('TODAY'),
});

function parsePeriodQuery(rawPeriod: unknown): EarningsPeriod {
  const parsed = PeriodQuerySchema.safeParse({
    period: typeof rawPeriod === 'string' ? rawPeriod.toUpperCase() : undefined,
  });
  if (!parsed.success) {
    throw new AppError(400, 'INVALID_PERIOD', 'Period must be TODAY, WEEK, or MONTH.');
  }
  return parsed.data.period;
}

export function createPartnerEarningsRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  authRepo: PartnerAuthRepository,
  earningsService: PartnerEarningsService,
): Router {
  const router = Router();
  const requireAuth = createPartnerAuthMiddleware(config, authRepo);

  router.get('/summary', requireAuth, async (req, res, next) => {
    try {
      const period = parsePeriodQuery(req.query.period);
      const result = await earningsService.getEarningsSummary({
        partnerId: req.partnerAuth!.partnerId,
        period,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/history', requireAuth, async (req, res, next) => {
    try {
      const period = parsePeriodQuery(req.query.period);
      const result = await earningsService.getEarningsHistory({
        partnerId: req.partnerAuth!.partnerId,
        period,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:earningId', requireAuth, async (req, res, next) => {
    try {
      const result = await earningsService.getEarningById({
        partnerId: req.partnerAuth!.partnerId,
        earningId: String(req.params.earningId),
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const period = parsePeriodQuery(req.query.period);
      const result = await earningsService.getEarningsDashboard({
        partnerId: req.partnerAuth!.partnerId,
        period,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
