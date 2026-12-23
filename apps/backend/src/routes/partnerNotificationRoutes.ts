import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import { createPartnerAuthMiddleware } from '../middleware/partnerAuthMiddleware';
import { validateBody } from '../middleware/validate';
import type { PartnerNotificationService } from '../modules/partnerNotifications/partnerNotificationService';
import type { PartnerAuthRepository } from '../repositories/partnerAuthRepository';

const RegisterTokenSchema = z.object({
  pushToken: z.string().trim().min(10).max(255),
  platform: z.enum(['ios', 'android']),
  deviceId: z.string().trim().max(120).optional(),
});

const RemoveTokenSchema = z.object({
  pushToken: z.string().trim().min(1).max(255).optional(),
});

export function createPartnerNotificationRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  authRepo: PartnerAuthRepository,
  notificationService: PartnerNotificationService,
): Router {
  const router = Router();
  const requireAuth = createPartnerAuthMiddleware(config, authRepo);

  router.post(
    '/token',
    requireAuth,
    validateBody(RegisterTokenSchema),
    async (req, res, next) => {
      try {
        const result = await notificationService.registerToken({
          partnerId: req.partnerAuth!.partnerId,
          pushToken: req.body.pushToken,
          platform: req.body.platform,
          deviceId: req.body.deviceId,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  const handleRemove = async (
    req: Parameters<Parameters<typeof router.delete>[1]>[0],
    res: Parameters<Parameters<typeof router.delete>[1]>[1],
    next: Parameters<Parameters<typeof router.delete>[1]>[2],
  ) => {
    try {
      const pushToken =
        typeof req.body?.pushToken === 'string' ? req.body.pushToken : undefined;
      const result = await notificationService.unregisterToken({
        partnerId: req.partnerAuth!.partnerId,
        pushToken,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  router.delete('/token', requireAuth, validateBody(RemoveTokenSchema), handleRemove);
  router.post('/token/remove', requireAuth, validateBody(RemoveTokenSchema), handleRemove);

  router.get('/preferences', requireAuth, async (req, res, next) => {
    try {
      const result = await notificationService.getNotificationPreferences(
        req.partnerAuth!.partnerId,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
