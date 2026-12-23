import type { AppConfig } from '../../config/env';
import type {
  AdminPartnerDetailRecord,
  AdminRepository,
} from '../../repositories/adminRepository';
import type { DocumentSlotKey } from '../../repositories/partnerOnboardingRepository';
import { AppError } from '../../types/errors';
import { maskBankAccountFromLast4 } from '../../utils/bankCrypto';
import {
  PartnerAccountStatus,
  generateRefreshToken,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyPasswordHash,
} from '../../utils/partnerCrypto';

export const ADMIN_MAX_FAILED_LOGINS = 5;
export const ADMIN_LOCKOUT_MS = 15 * 60 * 1000;
export const ADMIN_ACCESS_TTL_SECONDS = 15 * 60;
export const ADMIN_REFRESH_TTL_MS = 12 * 60 * 60 * 1000;

export interface AdminProvisionAuthority {
  configured: boolean;
  authorized: boolean;
  actorId?: string;
}

function validateRequiredKycDocumentsPresent(partner: AdminPartnerDetailRecord): void {
  const uploadedSlots = new Set(
    partner.documents
      .filter(
        (d) =>
          d.status === 'UPLOADED' ||
          d.status === 'UNDER_REVIEW' ||
          d.status === 'APPROVED',
      )
      .map((d) => d.slotKey),
  );

  const required: DocumentSlotKey[] = ['dlFront', 'dlBack', 'profilePhoto'];
  const vType = partner.vehicle?.vehicleType;
  if (!vType) {
    throw new AppError(
      409,
      'INCOMPLETE_ONBOARDING',
      'Partner vehicle details are missing and cannot be approved.',
    );
  }
  if (vType === 'MOTORCYCLE' || vType === 'SCOOTER' || vType === 'OTHER') {
    required.push('vehicleRc', 'vehicleInsurance');
  }

  const missing = required.filter((slot) => !uploadedSlots.has(slot));
  if (missing.length > 0) {
    throw new AppError(
      409,
      'INCOMPLETE_ONBOARDING',
      `Cannot approve partner without required documents: ${missing.join(', ')}.`,
    );
  }
}

export class AdminService {
  constructor(
    private readonly repo: AdminRepository,
    private readonly config: Pick<AppConfig, 'jwtSecret'>,
    private readonly nowProvider: () => number = () => Date.now(),
  ) {}

  /**
   * Authorized admin provisioning boundary.
   * Requires an external trusted provisioning authority; never exposed as a public endpoint.
   */
  async provisionAdminAccount(
    params: { email: string; fullName: string; password: string },
    authority: AdminProvisionAuthority,
  ) {
    if (!authority.configured) {
      throw new AppError(
        503,
        'PROVISIONING_UNAVAILABLE',
        'Admin provisioning authority is not configured.',
      );
    }
    if (!authority.authorized) {
      await this.repo.recordAuditLog({
        actorId: authority.actorId ?? null,
        actorRole: 'ANONYMOUS',
        action: 'UNAUTHORIZED_ADMIN_PROVISIONING',
      });
      throw new AppError(403, 'FORBIDDEN', 'Unauthorized admin provisioning attempt.');
    }
    if (params.password.length < 12) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Admin password must be at least 12 characters.',
      );
    }

    const existing = await this.repo.findAdminByEmail(params.email.trim());
    if (existing) {
      throw new AppError(409, 'ADMIN_EXISTS', 'An admin account with this email already exists.');
    }

    const created = await this.repo.createAdmin({
      email: params.email.trim().toLowerCase(),
      fullName: params.fullName.trim(),
      passwordHash: hashPassword(params.password),
    });

    await this.repo.recordAuditLog({
      actorId: authority.actorId ?? 'system-bootstrap',
      actorRole: 'SYSTEM',
      action: 'ADMIN_PROVISIONED',
      metadata: { adminId: created.id },
    });

    return {
      id: created.id,
      email: created.email,
      fullName: created.fullName,
    };
  }

  async login(params: { email: string; password: string }) {
    const email = params.email.trim().toLowerCase();
    const admin = await this.repo.findAdminByEmail(email);
    const nowMs = this.nowProvider();

    if (!admin) {
      await this.repo.recordAuditLog({
        actorId: null,
        actorRole: 'ANONYMOUS',
        action: 'ADMIN_LOGIN_FAILED',
        metadata: { reason: 'UNKNOWN_ACCOUNT' },
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (!admin.isActive) {
      throw new AppError(403, 'ADMIN_DISABLED', 'Administrator account is disabled.');
    }

    if (admin.lockedUntil && admin.lockedUntil.getTime() > nowMs) {
      throw new AppError(
        429,
        'ACCOUNT_LOCKED',
        'Too many failed login attempts. Try again later.',
      );
    }

    const ok = verifyPasswordHash(params.password, admin.passwordHash);
    if (!ok) {
      const nextAttempts = admin.failedLoginAttempts + 1;
      const lockedUntil =
        nextAttempts >= ADMIN_MAX_FAILED_LOGINS
          ? new Date(nowMs + ADMIN_LOCKOUT_MS)
          : null;
      await this.repo.recordFailedLogin(admin.id, nextAttempts, lockedUntil);
      await this.repo.recordAuditLog({
        actorId: admin.id,
        actorRole: 'ADMIN',
        action: 'ADMIN_LOGIN_FAILED',
        metadata: { attempts: nextAttempts, locked: Boolean(lockedUntil) },
      });
      if (lockedUntil) {
        throw new AppError(
          429,
          'ACCOUNT_LOCKED',
          'Too many failed login attempts. Account temporarily locked.',
        );
      }
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    await this.repo.resetLoginState(admin.id, new Date(nowMs));
    const refreshToken = generateRefreshToken();
    const session = await this.repo.createAdminSession({
      adminId: admin.id,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt: new Date(nowMs + ADMIN_REFRESH_TTL_MS),
    });

    const accessToken = signAccessToken(
      {
        sub: admin.id,
        role: 'ADMIN',
        accountStatus: 'APPROVED',
        sessionId: session.id,
      },
      this.config.jwtSecret,
      ADMIN_ACCESS_TTL_SECONDS,
    );

    await this.repo.recordAuditLog({
      actorId: admin.id,
      actorRole: 'ADMIN',
      action: 'ADMIN_LOGIN_SUCCESS',
    });

    return {
      accessToken,
      refreshToken,
      expiresAt: new Date(nowMs + ADMIN_ACCESS_TTL_SECONDS * 1000).toISOString(),
      admin: {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
      },
    };
  }

  async refreshSession(params: { refreshToken: string }) {
    const session = await this.repo.findAdminSessionByRefreshHash(
      hashToken(params.refreshToken.trim()),
    );
    const nowMs = this.nowProvider();
    if (!session || session.revokedAt || session.expiresAt.getTime() <= nowMs) {
      throw new AppError(401, 'UNAUTHORIZED', 'Admin session expired or revoked.');
    }

    const admin = await this.repo.findAdminById(session.adminId);
    if (!admin || !admin.isActive) {
      await this.repo.revokeAdminSession(session.id);
      throw new AppError(403, 'ADMIN_DISABLED', 'Administrator account is inactive.');
    }

    const nextRefresh = generateRefreshToken();
    const rotated = await this.repo.rotateAdminSession(
      session.id,
      hashToken(nextRefresh),
      new Date(nowMs + ADMIN_REFRESH_TTL_MS),
    );
    if (!rotated) {
      throw new AppError(401, 'UNAUTHORIZED', 'Admin session is no longer active.');
    }

    const accessToken = signAccessToken(
      {
        sub: admin.id,
        role: 'ADMIN',
        accountStatus: 'APPROVED',
        sessionId: session.id,
      },
      this.config.jwtSecret,
      ADMIN_ACCESS_TTL_SECONDS,
    );

    return {
      accessToken,
      refreshToken: nextRefresh,
      expiresAt: new Date(nowMs + ADMIN_ACCESS_TTL_SECONDS * 1000).toISOString(),
    };
  }

  async logout(params: { adminId: string; sessionId: string }) {
    await this.repo.revokeAdminSession(params.sessionId);
    await this.repo.recordAuditLog({
      actorId: params.adminId,
      actorRole: 'ADMIN',
      action: 'ADMIN_LOGOUT',
    });
    return { message: 'Admin logged out successfully.' };
  }

  async listPartners(params: {
    status?: PartnerAccountStatus;
    page: number;
    limit: number;
  }) {
    const safeLimit = Math.min(Math.max(1, params.limit), 50);
    const safePage = Math.max(1, params.page);
    const offset = (safePage - 1) * safeLimit;

    const { items, total } = await this.repo.listPartners({
      status: params.status,
      limit: safeLimit,
      offset,
    });

    return {
      page: safePage,
      limit: safeLimit,
      total,
      partners: items.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
    };
  }

  async getPartnerDetail(partnerId: string) {
    const detail = await this.repo.getPartnerDetail(partnerId);
    if (!detail) {
      throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    }
    return {
      partner: {
        id: detail.id,
        fullName: detail.fullName,
        phone: detail.phone,
        email: detail.email,
        dob: detail.dob,
        address: detail.residentialAddress,
        city: detail.city,
        state: detail.state,
        pincode: detail.pincode,
        accountStatus: detail.accountStatus,
        isOnline: detail.isOnline,
        rejectionReasons: detail.rejectionReasons,
        reviewedByAdminId: detail.reviewedByAdminId,
        reviewedAt: detail.reviewedAt?.toISOString() ?? null,
        vehicle: detail.vehicle,
        bankAccount:
          detail.bankName || detail.bankAccountLast4
            ? {
                bankName: detail.bankName,
                maskedAccountNumber: maskBankAccountFromLast4(detail.bankAccountLast4),
                ifscCode: detail.bankIfsc,
                verificationStatus: detail.bankVerificationStatus,
              }
            : null,
        documents: detail.documents,
      },
    };
  }

  async approvePartner(params: { adminId: string; partnerId: string }) {
    if (params.adminId === params.partnerId) {
      throw new AppError(
        403,
        'SELF_APPROVAL_FORBIDDEN',
        'Reviewers cannot approve their own partner application.',
      );
    }
    const detail = await this.repo.getPartnerDetail(params.partnerId);
    if (!detail) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (detail.accountStatus !== 'UNDER_REVIEW') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot approve partner from status ${detail.accountStatus}.`,
      );
    }

    validateRequiredKycDocumentsPresent(detail);

    const now = new Date(this.nowProvider());
    await this.repo.updatePartnerStatus({
      partnerId: params.partnerId,
      accountStatus: 'APPROVED',
      rejectionReasons: [],
      adminId: params.adminId,
      now,
      markDocsStatus: 'APPROVED',
    });

    await this.repo.recordAuditLog({
      actorId: params.adminId,
      actorRole: 'ADMIN',
      targetPartnerId: params.partnerId,
      action: 'PARTNER_APPROVED',
    });

    return {
      partnerId: params.partnerId,
      accountStatus: 'APPROVED' as const,
      reviewedByAdminId: params.adminId,
      reviewedAt: now.toISOString(),
    };
  }

  async rejectPartner(params: {
    adminId: string;
    partnerId: string;
    reasons: string[];
  }) {
    if (params.adminId === params.partnerId) {
      throw new AppError(
        403,
        'SELF_APPROVAL_FORBIDDEN',
        'Reviewers cannot reject their own application.',
      );
    }
    const cleanReasons = params.reasons.map((r) => r.trim()).filter(Boolean);
    if (cleanReasons.length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'At least one rejection reason is required.');
    }

    const detail = await this.repo.getPartnerDetail(params.partnerId);
    if (!detail) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (detail.accountStatus !== 'UNDER_REVIEW') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot reject partner from status ${detail.accountStatus}.`,
      );
    }

    const now = new Date(this.nowProvider());
    await this.repo.updatePartnerStatus({
      partnerId: params.partnerId,
      accountStatus: 'REJECTED',
      rejectionReasons: cleanReasons,
      adminId: params.adminId,
      now,
    });

    await this.repo.recordAuditLog({
      actorId: params.adminId,
      actorRole: 'ADMIN',
      targetPartnerId: params.partnerId,
      action: 'PARTNER_REJECTED',
      metadata: { reasons: cleanReasons },
    });

    return {
      partnerId: params.partnerId,
      accountStatus: 'REJECTED' as const,
      rejectionReasons: cleanReasons,
      reviewedByAdminId: params.adminId,
      reviewedAt: now.toISOString(),
    };
  }

  async suspendPartner(params: {
    adminId: string;
    partnerId: string;
    reason: string;
  }) {
    const cleanReason = params.reason.trim();
    if (!cleanReason) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Suspension reason is required.');
    }
    const detail = await this.repo.getPartnerDetail(params.partnerId);
    if (!detail) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (detail.accountStatus !== 'APPROVED') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Only APPROVED partners can be suspended (current: ${detail.accountStatus}).`,
      );
    }

    const now = new Date(this.nowProvider());
    await this.repo.updatePartnerStatus({
      partnerId: params.partnerId,
      accountStatus: 'SUSPENDED',
      isOnline: false,
      rejectionReasons: [cleanReason],
      adminId: params.adminId,
      now,
    });

    await this.repo.recordAuditLog({
      actorId: params.adminId,
      actorRole: 'ADMIN',
      targetPartnerId: params.partnerId,
      action: 'PARTNER_SUSPENDED',
      metadata: { reason: cleanReason },
    });

    return {
      partnerId: params.partnerId,
      accountStatus: 'SUSPENDED' as const,
      isOnline: false,
      reviewedByAdminId: params.adminId,
      reviewedAt: now.toISOString(),
    };
  }

  async reinstatePartner(params: {
    adminId: string;
    partnerId: string;
    reason?: string;
  }) {
    const detail = await this.repo.getPartnerDetail(params.partnerId);
    if (!detail) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner not found.');
    if (detail.accountStatus !== 'SUSPENDED') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Only SUSPENDED partners can be reinstated (current: ${detail.accountStatus}).`,
      );
    }

    validateRequiredKycDocumentsPresent(detail);

    const now = new Date(this.nowProvider());
    await this.repo.updatePartnerStatus({
      partnerId: params.partnerId,
      accountStatus: 'APPROVED',
      rejectionReasons: [],
      adminId: params.adminId,
      now,
    });

    await this.repo.recordAuditLog({
      actorId: params.adminId,
      actorRole: 'ADMIN',
      targetPartnerId: params.partnerId,
      action: 'PARTNER_REINSTATED',
      metadata: params.reason ? { reason: params.reason.trim() } : {},
    });

    return {
      partnerId: params.partnerId,
      accountStatus: 'APPROVED' as const,
      reviewedByAdminId: params.adminId,
      reviewedAt: now.toISOString(),
    };
  }
}
