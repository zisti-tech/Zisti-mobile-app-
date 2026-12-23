import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env';
import { createPartnerAuthMiddleware } from '../middleware/partnerAuthMiddleware';
import { validateBody } from '../middleware/validate';
import type { PartnerOnboardingService } from '../modules/partnerOnboarding/partnerOnboardingService';
import type { PartnerAuthRepository } from '../repositories/partnerAuthRepository';
import type { DocumentSlotKey } from '../repositories/partnerOnboardingRepository';
import { AppError } from '../types/errors';
import {
  MAX_KYC_DOCUMENT_BYTES,
} from '../services/privateStorage';
import { parseMultipartFormData } from '../utils/multipartParser';

const PersonalInfoSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  verifiedPhone: z.string().optional(),
  email: z.string().trim().email().optional().or(z.literal('')),
  dob: z.string().trim().min(4).max(20),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().min(6).max(10),
});

const VehicleDetailsSchema = z.object({
  vehicleType: z.enum(['MOTORCYCLE', 'SCOOTER', 'BICYCLE', 'OTHER']),
  registrationNumber: z.string().trim().max(32).optional(),
  manufacturer: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(80),
  color: z.string().trim().min(1).max(40),
});

const DrivingLicenceSchema = z.object({
  licenceNumber: z.string().trim().min(4).max(40),
  issuingState: z.string().trim().min(2).max(80),
  expiryDate: z.string().trim().min(4).max(20),
});

const BankDetailsSchema = z.object({
  accountHolderName: z.string().trim().min(2).max(120),
  accountNumber: z.string().trim().min(9).max(24),
  ifscCode: z.string().trim().min(11).max(11),
  bankName: z.string().trim().min(2).max(120),
});

const DraftSchema = z.object({
  personalInfo: PersonalInfoSchema.optional(),
  vehicleDetails: VehicleDetailsSchema.optional(),
  drivingLicence: DrivingLicenceSchema.optional(),
  bankDetails: BankDetailsSchema.optional(),
});

const SubmitSchema = z.object({
  personalInfo: PersonalInfoSchema,
  vehicleDetails: VehicleDetailsSchema,
  drivingLicence: DrivingLicenceSchema,
  bankDetails: BankDetailsSchema,
  documentSlots: z.array(
    z.enum([
      'dlFront',
      'dlBack',
      'vehicleRc',
      'vehicleInsurance',
      'vehiclePermit',
      'profilePhoto',
    ]),
  ),
});

const ResubmitSchema = z.object({
  slots: z
    .array(
      z.enum([
        'dlFront',
        'dlBack',
        'vehicleRc',
        'vehicleInsurance',
        'vehiclePermit',
        'profilePhoto',
      ]),
    )
    .min(1),
});

export function createPartnerOnboardingRouter(
  config: Pick<AppConfig, 'jwtSecret'>,
  authRepo: PartnerAuthRepository,
  onboardingService: PartnerOnboardingService,
): Router {
  const router = Router();
  const requireAuth = createPartnerAuthMiddleware(config, authRepo, {
    allowRejected: true,
  });

  // Retrieve authenticated partner onboarding profile & progress
  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const result = await onboardingService.getOnboardingProfile(req.partnerAuth!.partnerId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.put('/personal', requireAuth, validateBody(PersonalInfoSchema), async (req, res, next) => {
    try {
      const result = await onboardingService.savePersonalInfo(req.partnerAuth!.partnerId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.put('/vehicle', requireAuth, validateBody(VehicleDetailsSchema), async (req, res, next) => {
    try {
      const result = await onboardingService.saveVehicleDetails(req.partnerAuth!.partnerId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.put('/bank', requireAuth, validateBody(BankDetailsSchema), async (req, res, next) => {
    try {
      const result = await onboardingService.saveBankDetails(req.partnerAuth!.partnerId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/draft', requireAuth, validateBody(DraftSchema), async (req, res, next) => {
    try {
      const result = await onboardingService.saveDraft(req.partnerAuth!.partnerId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/documents', requireAuth, async (req, res, next) => {
    try {
      const { fields, files } = await parseMultipartFormData(
        req,
        MAX_KYC_DOCUMENT_BYTES + 512 * 1024,
      );
      const file = files[0];
      if (!fields.slot || !file) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Both document slot and file are required.');
      }
      const result = await onboardingService.uploadDocument({
        partnerId: req.partnerAuth!.partnerId,
        slotKey: fields.slot,
        mimeType: file.mimeType,
        buffer: file.buffer,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/documents/:slot', requireAuth, async (req, res, next) => {
    try {
      const slot = String(req.params.slot) as DocumentSlotKey;
      const targetPartnerId =
        typeof req.query.partnerId === 'string' && req.query.partnerId.trim()
          ? req.query.partnerId.trim()
          : req.partnerAuth!.partnerId;
      const result = await onboardingService.getPrivateDocumentAccess({
        requesterId: req.partnerAuth!.partnerId,
        requesterRole: req.partnerAuth!.role,
        targetPartnerId,
        slotKey: slot,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/submit', requireAuth, validateBody(SubmitSchema), async (req, res, next) => {
    try {
      const result = await onboardingService.submitOnboarding(
        req.partnerAuth!.partnerId,
        req.body,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/status', requireAuth, async (req, res, next) => {
    try {
      const result = await onboardingService.getStatus(req.partnerAuth!.partnerId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/rejections', requireAuth, async (req, res, next) => {
    try {
      const status = await onboardingService.getStatus(req.partnerAuth!.partnerId);
      res.status(200).json({ reasons: status.rejectionReasons });
    } catch (err) {
      next(err);
    }
  });

  router.post('/resubmit', requireAuth, validateBody(ResubmitSchema), async (req, res, next) => {
    try {
      const result = await onboardingService.resubmitRejected(
        req.partnerAuth!.partnerId,
        req.body.slots,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
