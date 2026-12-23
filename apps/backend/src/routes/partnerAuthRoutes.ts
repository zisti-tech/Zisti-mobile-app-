import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import { createPartnerAuthMiddleware } from '../middleware/partnerAuthMiddleware';
import { validateBody } from '../middleware/validate';
import type { PartnerAuthService } from '../modules/partnerAuth/partnerAuthService';
import type { PartnerAuthRepository } from '../repositories/partnerAuthRepository';

const RegisterSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(1).max(20),
  email: z.string().trim().email().optional(),
});

const SendOtpSchema = z.object({
  phone: z.string().trim().min(1).max(20),
});

const VerifyOtpSchema = z.object({
  phone: z.string().trim().min(1).max(20),
  otp: z.string().trim().min(1).max(10),
});

const RefreshSchema = z.object({
  refreshToken: z.string().trim().min(1),
});

const RecoverySchema = z.object({
  identifier: z.string().trim().min(3).max(255),
});

export function createPartnerAuthRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  repo: PartnerAuthRepository,
  authService: PartnerAuthService,
): Router {
  const router = Router();
  const requireAuth = createPartnerAuthMiddleware(config, repo);

  router.post('/register', validateBody(RegisterSchema), async (req, res, next) => {
    try {
      const result = await authService.registerPartner(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/otp/send', validateBody(SendOtpSchema), async (req, res, next) => {
    try {
      const result = await authService.sendOtp(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/otp/verify', validateBody(VerifyOtpSchema), async (req, res, next) => {
    try {
      const result = await authService.verifyOtp(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/refresh', validateBody(RefreshSchema), async (req, res, next) => {
    try {
      const result = await authService.refreshSession(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/recovery', validateBody(RecoverySchema), async (req, res, next) => {
    try {
      const result = await authService.requestRecovery(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', requireAuth, async (req, res, next) => {
    try {
      const result = await authService.logout({ sessionId: req.partnerAuth!.sessionId });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  const handleGetSession = async (
    req: Parameters<Parameters<typeof router.get>[1]>[0],
    res: Parameters<Parameters<typeof router.get>[1]>[1],
    next: Parameters<Parameters<typeof router.get>[1]>[2],
  ) => {
    try {
      const result = await authService.getSession({
        partnerId: req.partnerAuth!.partnerId,
        sessionId: req.partnerAuth!.sessionId,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  router.get('/session', requireAuth, handleGetSession);
  router.get('/me', requireAuth, handleGetSession);

  return router;
}
