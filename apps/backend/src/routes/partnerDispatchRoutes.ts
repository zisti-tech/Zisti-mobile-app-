import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import {
  createPartnerAuthMiddleware,
  requireApprovedPartner,
} from '../middleware/partnerAuthMiddleware';
import { validateBody } from '../middleware/validate';
import type { PartnerDispatchService } from '../modules/partnerDispatch/partnerDispatchService';
import type { PartnerAuthRepository } from '../repositories/partnerAuthRepository';

const RejectOfferSchema = z.object({
  reason: z.string().trim().max(200).optional(),
});

export function createPartnerDispatchRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  authRepo: PartnerAuthRepository,
  dispatchService: PartnerDispatchService,
): Router {
  const router = Router();
  const requireAuth = createPartnerAuthMiddleware(config, authRepo);

  const handleListOffers = async (
    req: Parameters<Parameters<typeof router.get>[1]>[0],
    res: Parameters<Parameters<typeof router.get>[1]>[1],
    next: Parameters<Parameters<typeof router.get>[1]>[2],
  ) => {
    try {
      const result = await dispatchService.listAvailableOffers(req.partnerAuth!.partnerId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  router.get('/offers', requireAuth, requireApprovedPartner, handleListOffers);
  router.get('/offers/pending', requireAuth, requireApprovedPartner, handleListOffers);

  router.get('/offers/:offerId', requireAuth, requireApprovedPartner, async (req, res, next) => {
    try {
      const result = await dispatchService.getOfferById(
        req.partnerAuth!.partnerId,
        String(req.params.offerId),
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/offers/:offerId/accept',
    requireAuth,
    requireApprovedPartner,
    async (req, res, next) => {
      try {
        const result = await dispatchService.acceptOffer(
          req.partnerAuth!.partnerId,
          String(req.params.offerId),
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  const handleReject = async (
    req: Parameters<Parameters<typeof router.post>[1]>[0],
    res: Parameters<Parameters<typeof router.post>[1]>[1],
    next: Parameters<Parameters<typeof router.post>[1]>[2],
  ) => {
    try {
      const result = await dispatchService.rejectOffer(
        req.partnerAuth!.partnerId,
        String(req.params.offerId),
        req.body?.reason,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  router.post(
    '/offers/:offerId/reject',
    requireAuth,
    requireApprovedPartner,
    validateBody(RejectOfferSchema),
    handleReject,
  );
  router.post(
    '/offers/:offerId/decline',
    requireAuth,
    requireApprovedPartner,
    validateBody(RejectOfferSchema),
    handleReject,
  );

  router.get('/active', requireAuth, async (req, res, next) => {
    try {
      const result = await dispatchService.getActiveAssignment(req.partnerAuth!.partnerId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/history', requireAuth, async (req, res, next) => {
    try {
      const rawStatus =
        typeof req.query.status === 'string'
          ? req.query.status.trim().toUpperCase()
          : undefined;
      const status =
        rawStatus === 'DELIVERED' || rawStatus === 'CANCELLED' ? rawStatus : undefined;
      const result = await dispatchService.listDeliveryHistory({
        partnerId: req.partnerAuth!.partnerId,
        status,
        from: typeof req.query.from === 'string' ? req.query.from : undefined,
        to: typeof req.query.to === 'string' ? req.query.to : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 20,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
