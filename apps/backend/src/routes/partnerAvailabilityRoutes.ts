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

const UpdateAvailabilitySchema = z.object({
  isOnline: z.boolean(),
});

export function createPartnerAvailabilityRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  authRepo: PartnerAuthRepository,
  dispatchService: PartnerDispatchService,
): Router {
  const router = Router();
  const requireAuth = createPartnerAuthMiddleware(config, authRepo);

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const result = await dispatchService.getAvailability(req.partnerAuth!.partnerId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  const handleUpdate = async (
    req: Parameters<Parameters<typeof router.put>[1]>[0],
    res: Parameters<Parameters<typeof router.put>[1]>[1],
    next: Parameters<Parameters<typeof router.put>[1]>[2],
  ) => {
    try {
      const result = await dispatchService.setAvailability(
        req.partnerAuth!.partnerId,
        req.body.isOnline,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  router.put(
    '/',
    requireAuth,
    requireApprovedPartner,
    validateBody(UpdateAvailabilitySchema),
    handleUpdate,
  );
  router.patch(
    '/',
    requireAuth,
    requireApprovedPartner,
    validateBody(UpdateAvailabilitySchema),
    handleUpdate,
  );

  return router;
}
