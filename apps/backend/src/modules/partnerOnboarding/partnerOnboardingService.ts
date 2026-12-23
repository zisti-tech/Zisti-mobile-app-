import type { AppConfig } from '../../config/env';
import type {
  DocumentSlotKey,
  PartnerDocumentRecord,
  PartnerOnboardingProfileRecord,
  PartnerOnboardingRepository,
  VehicleType,
} from '../../repositories/partnerOnboardingRepository';
import type { PrivateStorageService } from '../../services/privateStorage';
import { AppError } from '../../types/errors';
import {
  encryptSensitiveText,
  maskBankAccountFromLast4,
  maskPlaintextWithLast4,
} from '../../utils/bankCrypto';

const VALID_SLOTS = new Set<DocumentSlotKey>([
  'dlFront',
  'dlBack',
  'vehicleRc',
  'vehicleInsurance',
  'vehiclePermit',
  'profilePhoto',
]);

function requiresMotorizedDocs(vehicleType: VehicleType): boolean {
  return vehicleType === 'MOTORCYCLE' || vehicleType === 'SCOOTER' || vehicleType === 'OTHER';
}

function isValidIfsc(ifsc: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase());
}

function sanitizePublicProfile(
  profile: PartnerOnboardingProfileRecord,
  docs: PartnerDocumentRecord[],
  vehicle: Awaited<ReturnType<PartnerOnboardingRepository['getVehicleDetails']>>,
) {
  return {
    partner: {
      id: profile.id,
      fullName: profile.fullName,
      phone: profile.phone,
      email: profile.email,
      dob: profile.dob,
      address: profile.residentialAddress,
      city: profile.city,
      state: profile.state,
      pincode: profile.pincode,
      accountStatus: profile.accountStatus,
      rejectionReasons: profile.rejectionReasons,
    },
    vehicle: vehicle
      ? {
          vehicleType: vehicle.vehicleType,
          registrationNumber: vehicle.registrationNumber,
          manufacturer: vehicle.manufacturer,
          model: vehicle.model,
          color: vehicle.color,
          verificationStatus: vehicle.verificationStatus,
        }
      : null,
    drivingLicence: profile.dlNumberMasked
      ? {
          maskedNumber: profile.dlNumberMasked,
          issuingState: profile.dlIssuingState,
          expiryDate: profile.dlExpiryDate,
        }
      : null,
    bankAccount:
      profile.bankName || profile.bankAccountLast4
        ? {
            accountHolderName: profile.bankAccountHolderName,
            bankName: profile.bankName,
            maskedAccountNumber: maskBankAccountFromLast4(profile.bankAccountLast4),
            ifscCode: profile.bankIfsc,
            verificationStatus: profile.bankVerificationStatus,
          }
        : null,
    documents: docs.map((d) => ({
      id: d.id,
      slotKey: d.slotKey,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      status: d.status,
      expiryDate: d.expiryDate,
      rejectionReason: d.rejectionReason,
      updatedAt: d.updatedAt.toISOString(),
    })),
  };
}

export class PartnerOnboardingService {
  constructor(
    private readonly repo: PartnerOnboardingRepository,
    private readonly storage: PrivateStorageService,
    private readonly config: Pick<AppConfig, 'partnerBankEncryptionKey'>,
  ) {}

  async getOnboardingProfile(partnerId: string) {
    const profile = await this.repo.getPartnerProfile(partnerId);
    if (!profile) {
      throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner profile not found.');
    }
    const [docs, vehicle] = await Promise.all([
      this.repo.listDocuments(partnerId),
      this.repo.getVehicleDetails(partnerId),
    ]);
    return sanitizePublicProfile(profile, docs, vehicle);
  }

  async savePersonalInfo(
    partnerId: string,
    data: {
      fullName: string;
      email?: string;
      dob: string;
      address: string;
      city: string;
      state: string;
      pincode: string;
    },
  ) {
    const profile = await this.repo.getPartnerProfile(partnerId);
    if (!profile) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (!/^\d{6}$/.test(data.pincode.trim())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Enter a valid 6-digit PIN code.');
    }

    await this.repo.savePersonalInfo(partnerId, {
      fullName: data.fullName.trim(),
      email: data.email?.trim() || undefined,
      dob: data.dob.trim(),
      address: data.address.trim(),
      city: data.city.trim(),
      state: data.state.trim(),
      pincode: data.pincode.trim(),
    });
    return { saved: true };
  }

  async saveVehicleDetails(
    partnerId: string,
    data: {
      vehicleType: VehicleType;
      registrationNumber?: string;
      manufacturer: string;
      model: string;
      color: string;
    },
  ) {
    if (requiresMotorizedDocs(data.vehicleType)) {
      const reg = (data.registrationNumber || '').trim().toUpperCase();
      if (!/^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{3,4}$/.test(reg.replace(/[\s-]/g, ''))) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Enter a valid vehicle registration number for motorized vehicles.',
        );
      }
    }
    const vehicle = await this.repo.saveVehicleDetails(partnerId, {
      vehicleType: data.vehicleType,
      registrationNumber: data.registrationNumber?.trim().toUpperCase() || undefined,
      manufacturer: data.manufacturer.trim(),
      model: data.model.trim(),
      color: data.color.trim(),
    });
    return { saved: true, vehicle };
  }

  async saveBankDetails(
    partnerId: string,
    data: {
      accountHolderName: string;
      accountNumber: string;
      ifscCode: string;
      bankName: string;
    },
  ) {
    const cleanAcct = data.accountNumber.replace(/\s+/g, '');
    if (!/^\d{9,18}$/.test(cleanAcct)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Enter a valid 9 to 18 digit bank account number.',
      );
    }
    const cleanIfsc = data.ifscCode.trim().toUpperCase();
    if (!isValidIfsc(cleanIfsc)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Enter a valid 11-character IFSC code.');
    }

    const encrypted = encryptSensitiveText(cleanAcct, this.config.partnerBankEncryptionKey);
    const last4 = cleanAcct.slice(-4);

    await this.repo.saveBankDetails(partnerId, {
      accountHolderName: data.accountHolderName.trim(),
      bankName: data.bankName.trim(),
      bankAccountEncrypted: encrypted,
      bankAccountLast4: last4,
      ifscCode: cleanIfsc,
    });

    return {
      saved: true,
      maskedAccountNumber: maskBankAccountFromLast4(last4),
      verificationStatus: 'PENDING' as const,
    };
  }

  async saveDraft(
    partnerId: string,
    payload: {
      personalInfo?: {
        fullName: string;
        email?: string;
        dob: string;
        address: string;
        city: string;
        state: string;
        pincode: string;
      };
      vehicleDetails?: {
        vehicleType: VehicleType;
        registrationNumber?: string;
        manufacturer: string;
        model: string;
        color: string;
      };
      drivingLicence?: {
        licenceNumber: string;
        issuingState: string;
        expiryDate: string;
      };
      bankDetails?: {
        accountHolderName: string;
        accountNumber: string;
        ifscCode: string;
        bankName: string;
      };
    },
  ) {
    if (payload.personalInfo) {
      await this.savePersonalInfo(partnerId, payload.personalInfo);
    }
    if (payload.vehicleDetails) {
      await this.saveVehicleDetails(partnerId, payload.vehicleDetails);
    }
    if (payload.drivingLicence) {
      const cleanDl = payload.drivingLicence.licenceNumber.trim().toUpperCase();
      await this.repo.saveDrivingLicence(partnerId, {
        dlNumberEncrypted: encryptSensitiveText(cleanDl, this.config.partnerBankEncryptionKey),
        dlNumberMasked: maskPlaintextWithLast4(cleanDl),
        issuingState: payload.drivingLicence.issuingState.trim(),
        expiryDate: payload.drivingLicence.expiryDate.trim(),
      });
    }
    if (payload.bankDetails) {
      await this.saveBankDetails(partnerId, payload.bankDetails);
    }
    return { saved: true };
  }

  async uploadDocument(params: {
    partnerId: string;
    slotKey: string;
    mimeType: string;
    buffer: Buffer;
  }) {
    if (!VALID_SLOTS.has(params.slotKey as DocumentSlotKey)) {
      throw new AppError(400, 'INVALID_DOCUMENT_SLOT', 'Unsupported document slot.');
    }
    const slotKey = params.slotKey as DocumentSlotKey;

    const stored = await this.storage.putPrivateDocument({
      partnerId: params.partnerId,
      slotKey,
      mimeType: params.mimeType,
      buffer: params.buffer,
    });

    const record = await this.repo.upsertDocument({
      partnerId: params.partnerId,
      slotKey,
      storageObjectKey: stored.objectKey,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      status: 'UPLOADED',
    });

    return {
      documentId: record.id,
      slotKey: record.slotKey,
      status: record.status,
    };
  }

  async getPrivateDocumentAccess(params: {
    requesterId: string;
    requesterRole: 'PARTNER' | 'ADMIN';
    targetPartnerId: string;
    slotKey: DocumentSlotKey;
  }) {
    if (
      params.requesterRole !== 'ADMIN' &&
      params.requesterId !== params.targetPartnerId
    ) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'You are not authorized to access this partner document.',
      );
    }
    const doc = await this.repo.getDocumentBySlot(params.targetPartnerId, params.slotKey);
    if (!doc) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
    }
    const access = await this.storage.createPrivateAccessReference({
      objectKey: doc.storageObjectKey,
    });
    return {
      documentId: doc.id,
      slotKey: doc.slotKey,
      status: doc.status,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      accessMode: access.accessMode,
    };
  }

  async submitOnboarding(
    partnerId: string,
    payload: {
      personalInfo: {
        fullName: string;
        email?: string;
        dob: string;
        address: string;
        city: string;
        state: string;
        pincode: string;
      };
      vehicleDetails: {
        vehicleType: VehicleType;
        registrationNumber?: string;
        manufacturer: string;
        model: string;
        color: string;
      };
      drivingLicence: {
        licenceNumber: string;
        issuingState: string;
        expiryDate: string;
      };
      bankDetails: {
        accountHolderName: string;
        accountNumber: string;
        ifscCode: string;
        bankName: string;
      };
      documentSlots: DocumentSlotKey[];
    },
  ) {
    const existing = await this.repo.getPartnerProfile(partnerId);
    if (!existing) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');

    if (existing.accountStatus === 'UNDER_REVIEW' || existing.accountStatus === 'APPROVED') {
      throw new AppError(
        409,
        'DUPLICATE_SUBMISSION',
        `Onboarding is already ${existing.accountStatus}.`,
      );
    }

    await this.saveDraft(partnerId, payload);

    const uploadedDocs = await this.repo.listDocuments(partnerId);
    const uploadedSet = new Set(uploadedDocs.map((d) => d.slotKey));

    const requiredSlots: DocumentSlotKey[] = ['dlFront', 'dlBack', 'profilePhoto'];
    if (requiresMotorizedDocs(payload.vehicleDetails.vehicleType)) {
      requiredSlots.push('vehicleRc', 'vehicleInsurance');
    }

    const missing = requiredSlots.filter((slot) => !uploadedSet.has(slot));
    if (missing.length > 0) {
      throw new AppError(
        400,
        'MISSING_REQUIRED_DOCUMENTS',
        `Upload required documents before submitting: ${missing.join(', ')}.`,
      );
    }

    await this.repo.markDocumentsStatus(partnerId, Array.from(uploadedSet), 'UNDER_REVIEW');
    const updated = await this.repo.updateApplicationStatus({
      partnerId,
      accountStatus: 'UNDER_REVIEW',
      rejectionReasons: [],
    });

    return {
      accountStatus: updated?.accountStatus ?? 'UNDER_REVIEW',
      updatedAt: (updated?.updatedAt ?? new Date()).toISOString(),
    };
  }

  async getStatus(partnerId: string) {
    const profile = await this.repo.getPartnerProfile(partnerId);
    if (!profile) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    return {
      accountStatus: profile.accountStatus,
      rejectionReasons: profile.rejectionReasons,
      updatedAt: profile.updatedAt.toISOString(),
    };
  }

  async resubmitRejected(partnerId: string, slots: DocumentSlotKey[]) {
    const profile = await this.repo.getPartnerProfile(partnerId);
    if (!profile) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (profile.accountStatus !== 'REJECTED') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Only rejected applications can be resubmitted.',
      );
    }

    const docs = await this.repo.listDocuments(partnerId);
    const docMap = new Map(docs.map((d) => [d.slotKey, d]));
    for (const slot of slots) {
      if (!docMap.has(slot)) {
        throw new AppError(
          400,
          'MISSING_REQUIRED_DOCUMENTS',
          `Document slot ${slot} must be uploaded before resubmitting.`,
        );
      }
    }

    await this.repo.markDocumentsStatus(partnerId, slots, 'UNDER_REVIEW');
    const updated = await this.repo.updateApplicationStatus({
      partnerId,
      accountStatus: 'UNDER_REVIEW',
      rejectionReasons: [],
    });

    return {
      accountStatus: updated?.accountStatus ?? 'UNDER_REVIEW',
      updatedAt: (updated?.updatedAt ?? new Date()).toISOString(),
    };
  }

  async listPendingForAdmin() {
    const rows = await this.repo.listPendingApplications();
    return {
      applications: rows.map((p) => ({
        id: p.id,
        fullName: p.fullName,
        phone: p.phone,
        accountStatus: p.accountStatus,
        updatedAt: p.updatedAt.toISOString(),
      })),
    };
  }

  async approveApplication(params: { adminId: string; targetPartnerId: string }) {
    if (params.adminId === params.targetPartnerId) {
      throw new AppError(
        403,
        'SELF_APPROVAL_FORBIDDEN',
        'Partners cannot approve their own onboarding application.',
      );
    }
    const profile = await this.repo.getPartnerProfile(params.targetPartnerId);
    if (!profile) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (profile.accountStatus !== 'UNDER_REVIEW') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Only UNDER_REVIEW applications can be approved.',
      );
    }

    const docs = await this.repo.listDocuments(params.targetPartnerId);
    await this.repo.markDocumentsStatus(
      params.targetPartnerId,
      docs.map((d) => d.slotKey),
      'APPROVED',
      params.adminId,
      null,
    );

    const updated = await this.repo.updateApplicationStatus({
      partnerId: params.targetPartnerId,
      accountStatus: 'APPROVED',
      rejectionReasons: [],
      reviewedByAdminId: params.adminId,
      reviewedAt: new Date(),
    });

    return {
      partnerId: params.targetPartnerId,
      accountStatus: updated?.accountStatus ?? 'APPROVED',
      reviewedByAdminId: params.adminId,
      reviewedAt: updated?.reviewedAt?.toISOString() ?? new Date().toISOString(),
    };
  }

  async rejectApplication(params: {
    adminId: string;
    targetPartnerId: string;
    reasons: string[];
  }) {
    if (params.adminId === params.targetPartnerId) {
      throw new AppError(
        403,
        'SELF_APPROVAL_FORBIDDEN',
        'Partners cannot reject or review their own onboarding application.',
      );
    }
    if (!params.reasons || params.reasons.length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Provide at least one rejection reason.');
    }

    const profile = await this.repo.getPartnerProfile(params.targetPartnerId);
    if (!profile) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (profile.accountStatus !== 'UNDER_REVIEW') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Only UNDER_REVIEW applications can be rejected.',
      );
    }

    const updated = await this.repo.updateApplicationStatus({
      partnerId: params.targetPartnerId,
      accountStatus: 'REJECTED',
      rejectionReasons: params.reasons.map((r) => r.trim()).filter(Boolean),
      reviewedByAdminId: params.adminId,
      reviewedAt: new Date(),
    });

    return {
      partnerId: params.targetPartnerId,
      accountStatus: updated?.accountStatus ?? 'REJECTED',
      rejectionReasons: updated?.rejectionReasons ?? params.reasons,
      reviewedByAdminId: params.adminId,
      reviewedAt: updated?.reviewedAt?.toISOString() ?? new Date().toISOString(),
    };
  }
}
