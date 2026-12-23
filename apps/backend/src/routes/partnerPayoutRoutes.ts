import { Router } from 'express';
import type { AppConfig } from '../config/env';
import { createPartnerAuthMiddleware } from '../middleware/partnerAuthMiddleware';
import type { PartnerEarningsService } from '../modules/partnerEarnings/partnerEarningsService';
import type { PartnerAuthRepository } from '../repositories/partnerAuthRepository';

export function createPartnerPayoutRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  authRepo: PartnerAuthRepository,
  earningsService: PartnerEarningsService,
): Router {
  const router = Router();
  const requireAuth = createPartnerAuthMiddleware(config, authRepo);

  router.get('/summary', requireAuth, async (req, res, next) => {
    try {
      const result = await earningsService.getPayoutSummary(req.partnerAuth!.partnerId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:payoutId', requireAuth, async (req, res, next) => {
    try {
      const result = await earningsService.getPayoutById({
        partnerId: req.partnerAuth!.partnerId,
        payoutId: String(req.params.payoutId),
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const result = await earningsService.listPayouts(req.partnerAuth!.partnerId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
