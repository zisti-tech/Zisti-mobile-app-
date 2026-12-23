import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import { createAdminAuthMiddleware } from '../middleware/adminAuthMiddleware';
import { validateBody } from '../middleware/validate';
import type { AdminService } from '../modules/admin/adminService';
import type { AdminRepository } from '../repositories/adminRepository';
import type { PartnerAccountStatus } from '../utils/partnerCrypto';

const AdminLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const AdminRefreshSchema = z.object({
  refreshToken: z.string().trim().min(1),
});

const RejectSchema = z.object({
  reasons: z.array(z.string().trim().min(3).max(250)).min(1),
});

const SuspendSchema = z.object({
  reason: z.string().trim().min(3).max(250),
});

const ReinstateSchema = z.object({
  reason: z.string().trim().max(250).optional(),
});

const ALLOWED_STATUS_FILTERS = new Set<PartnerAccountStatus>([
  'REGISTERED',
  'DOCUMENTS_PENDING',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
]);

export function createAdminRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  adminRepo: AdminRepository,
  adminService: AdminService,
): Router {
  const router = Router();
  const requireAdmin = createAdminAuthMiddleware(config, adminRepo);

  // Admin Auth
  router.post('/auth/login', validateBody(AdminLoginSchema), async (req, res, next) => {
    try {
      const result = await adminService.login(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/refresh', validateBody(AdminRefreshSchema), async (req, res, next) => {
    try {
      const result = await adminService.refreshSession(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/logout', requireAdmin, async (req, res, next) => {
    try {
      const result = await adminService.logout({
        adminId: req.adminAuth!.adminId,
        sessionId: req.adminAuth!.sessionId,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/auth/session', requireAdmin, (req, res) => {
    res.status(200).json({ admin: req.adminAuth });
  });

  // Partner Management (ADMIN-only)
  router.get('/partners', requireAdmin, async (req, res, next) => {
    try {
      const rawStatus =
        typeof req.query.status === 'string'
          ? (req.query.status.trim().toUpperCase() as PartnerAccountStatus)
          : undefined;
      const status =
        rawStatus && ALLOWED_STATUS_FILTERS.has(rawStatus) ? rawStatus : undefined;
      const page = Number(req.query.page || 1) || 1;
      const limit = Number(req.query.limit || 20) || 20;

      const result = await adminService.listPartners({ status, page, limit });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/partners/:partnerId', requireAdmin, async (req, res, next) => {
    try {
      const result = await adminService.getPartnerDetail(String(req.params.partnerId));
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/partners/:partnerId/approve', requireAdmin, async (req, res, next) => {
    try {
      const result = await adminService.approvePartner({
        adminId: req.adminAuth!.adminId,
        partnerId: String(req.params.partnerId),
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/partners/:partnerId/reject',
    requireAdmin,
    validateBody(RejectSchema),
    async (req, res, next) => {
      try {
        const result = await adminService.rejectPartner({
          adminId: req.adminAuth!.adminId,
          partnerId: String(req.params.partnerId),
          reasons: req.body.reasons,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/partners/:partnerId/suspend',
    requireAdmin,
    validateBody(SuspendSchema),
    async (req, res, next) => {
      try {
        const result = await adminService.suspendPartner({
          adminId: req.adminAuth!.adminId,
          partnerId: String(req.params.partnerId),
          reason: req.body.reason,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/partners/:partnerId/reinstate',
    requireAdmin,
    validateBody(ReinstateSchema),
    async (req, res, next) => {
      try {
        const result = await adminService.reinstatePartner({
          adminId: req.adminAuth!.adminId,
          partnerId: String(req.params.partnerId),
          reason: req.body?.reason,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
