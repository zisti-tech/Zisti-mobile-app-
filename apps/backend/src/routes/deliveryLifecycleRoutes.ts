import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import {
  createPartnerAuthMiddleware,
  requireApprovedPartner,
} from '../middleware/partnerAuthMiddleware';
import { validateBody } from '../middleware/validate';
import type { DeliveryLifecycleService } from '../modules/deliveryLifecycle/deliveryLifecycleService';
import type { PartnerAuthRepository } from '../repositories/partnerAuthRepository';

const StageSchema = z.object({
  status: z.string().trim().min(1).max(40),
});

const LocationSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  accuracyMeters: z.number().optional(),
  recordedAt: z.string().optional(),
});

const VerifyOtpBodySchema = z.object({
  orderId: z.string().trim().min(1).optional(),
  otp: z.string().trim().min(1).max(10),
});

export function createDeliveryLifecycleRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  authRepo: PartnerAuthRepository,
  lifecycleService: DeliveryLifecycleService,
): Router {
  const router = Router();
  const requireAuth = createPartnerAuthMiddleware(config, authRepo);

  router.post(
    '/:assignmentId/stage',
    requireAuth,
    requireApprovedPartner,
    validateBody(StageSchema),
    async (req, res, next) => {
      try {
        const result = await lifecycleService.advanceStage({
          assignmentId: String(req.params.assignmentId),
          partnerId: req.partnerAuth!.partnerId,
          requestedStage: req.body.status,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:assignmentId/location',
    requireAuth,
    requireApprovedPartner,
    validateBody(LocationSchema),
    async (req, res, next) => {
      try {
        const result = await lifecycleService.recordLocation({
          assignmentId: String(req.params.assignmentId),
          partnerId: req.partnerAuth!.partnerId,
          latitude: req.body.latitude,
          longitude: req.body.longitude,
          accuracyMeters: req.body.accuracyMeters,
          recordedAt: req.body.recordedAt,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:assignmentId/location',
    requireAuth,
    async (req, res, next) => {
      try {
        const result = await lifecycleService.getLatestLocation({
          assignmentId: String(req.params.assignmentId),
          requesterId: req.partnerAuth!.partnerId,
          requesterRole: req.partnerAuth!.role,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  const handleVerifyOtp = async (
    req: Parameters<Parameters<typeof router.post>[1]>[0],
    res: Parameters<Parameters<typeof router.post>[1]>[1],
    next: Parameters<Parameters<typeof router.post>[1]>[2],
  ) => {
    try {
      const assignmentId =
        req.params.assignmentId ? String(req.params.assignmentId) : String(req.body.orderId || '');
      const result = await lifecycleService.verifyDeliveryOtpAndComplete({
        assignmentId,
        partnerId: req.partnerAuth!.partnerId,
        otp: req.body.otp,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  router.post(
    '/verify-otp',
    requireAuth,
    requireApprovedPartner,
    validateBody(VerifyOtpBodySchema),
    handleVerifyOtp,
  );
  router.post(
    '/:assignmentId/verify-otp',
    requireAuth,
    requireApprovedPartner,
    validateBody(VerifyOtpBodySchema),
    handleVerifyOtp,
  );
  router.post(
    '/:assignmentId/complete',
    requireAuth,
    requireApprovedPartner,
    validateBody(VerifyOtpBodySchema),
    handleVerifyOtp,
  );

  return router;
}
