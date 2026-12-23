import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import { createAdminAuthMiddleware } from '../middleware/adminAuthMiddleware';
import { createPartnerAuthMiddleware } from '../middleware/partnerAuthMiddleware';
import { validateBody } from '../middleware/validate';
import type { PartnerSupportService } from '../modules/partnerSupport/partnerSupportService';
import type { AdminRepository } from '../repositories/adminRepository';
import type { PartnerAuthRepository } from '../repositories/partnerAuthRepository';
import type { SupportTicketStatus } from '../repositories/partnerSupportRepository';

const CreateTicketSchema = z.object({
  category: z.enum([
    'ACCOUNT',
    'KYC',
    'PAYMENTS',
    'DELIVERY',
    'TECHNICAL_ISSUES',
    'OTHER',
  ]),
  subject: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(2000),
  assignmentId: z.string().trim().optional(),
});

const TriggerSosSchema = z.object({
  assignmentId: z.string().trim().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  note: z.string().trim().max(500).optional(),
});

const AdminUpdateTicketSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
  adminNotes: z.string().trim().max(1000).optional(),
});

export function createPartnerSupportRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  authRepo: PartnerAuthRepository,
  supportService: PartnerSupportService,
): Router {
  const router = Router();
  const requireAuth = createPartnerAuthMiddleware(config, authRepo);

  router.post(
    '/tickets',
    requireAuth,
    validateBody(CreateTicketSchema),
    async (req, res, next) => {
      try {
        const result = await supportService.createSupportTicket({
          partnerId: req.partnerAuth!.partnerId,
          ...req.body,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/tickets', requireAuth, async (req, res, next) => {
    try {
      const result = await supportService.listPartnerTickets(req.partnerAuth!.partnerId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/tickets/:ticketId', requireAuth, async (req, res, next) => {
    try {
      const result = await supportService.getPartnerTicketById(
        req.partnerAuth!.partnerId,
        String(req.params.ticketId),
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/sos',
    requireAuth,
    validateBody(TriggerSosSchema),
    async (req, res, next) => {
      try {
        const result = await supportService.triggerSos({
          partnerId: req.partnerAuth!.partnerId,
          ...req.body,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/sos/active', requireAuth, async (req, res, next) => {
    try {
      const result = await supportService.getActiveSos(req.partnerAuth!.partnerId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/sos/:sosId', requireAuth, async (req, res, next) => {
    try {
      const result = await supportService.getSosById(
        req.partnerAuth!.partnerId,
        String(req.params.sosId),
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminSupportRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  adminRepo: AdminRepository,
  supportService: PartnerSupportService,
): Router {
  const router = Router();
  const requireAdmin = createAdminAuthMiddleware(config, adminRepo);

  router.get('/tickets', requireAdmin, async (req, res, next) => {
    try {
      const rawStatus =
        typeof req.query.status === 'string'
          ? (req.query.status.trim().toUpperCase() as SupportTicketStatus)
          : undefined;
      const result = await supportService.adminListTickets(rawStatus);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/tickets/:ticketId',
    requireAdmin,
    validateBody(AdminUpdateTicketSchema),
    async (req, res, next) => {
      try {
        const result = await supportService.adminUpdateTicket({
          adminId: req.adminAuth!.adminId,
          ticketId: String(req.params.ticketId),
          status: req.body.status,
          adminNotes: req.body.adminNotes,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
