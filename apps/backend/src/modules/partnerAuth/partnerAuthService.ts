import type { AppConfig } from '../../config/env';
import type {
  PartnerAuthRepository,
  PartnerRecord,
} from '../../repositories/partnerAuthRepository';
import type { SmsProvider } from '../../services/smsProvider';
import { AppError } from '../../types/errors';
import {
  PartnerAccountStatus,
  generateRefreshToken,
  generateSecureOtp,
  hashOtp,
  hashToken,
  signAccessToken,
  verifyOtpHash,
} from '../../utils/partnerCrypto';

export const OTP_EXPIRY_SECONDS = 120;
export const OTP_RESEND_COOLDOWN_SECONDS = 30;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const OTP_MAX_REQUESTS_PER_WINDOW = 5;
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function normalizeIndianMobile(input: string): string | null {
  const digits = String(input || '').trim().replace(/\D/g, '');
  let tenDigits = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    tenDigits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    tenDigits = digits.slice(1);
  }
  return /^[6-9]\d{9}$/.test(tenDigits) ? `+91 ${tenDigits}` : null;
}

function assertAccountCanAuthenticate(status: PartnerAccountStatus): void {
  if (status === 'SUSPENDED' || status === 'REJECTED') {
    throw new AppError(
      403,
      'ACCOUNT_RESTRICTED',
      status === 'SUSPENDED'
        ? 'Your partner account is currently suspended.'
        : 'Your partner application was not approved. Please contact partner support.',
    );
  }
}

function toPublicPartner(partner: PartnerRecord) {
  return {
    id: partner.id,
    name: partner.fullName,
    phone: partner.phone,
    ...(partner.email ? { email: partner.email } : {}),
    accountStatus: partner.accountStatus,
  };
}

export class PartnerAuthService {
  constructor(
    private readonly repo: PartnerAuthRepository,
    private readonly smsProvider: SmsProvider,
    private readonly config: Pick<AppConfig, 'jwtSecret'>,
    private readonly nowProvider: () => number = () => Date.now(),
  ) {}

  async registerPartner(params: {
    name: string;
    phone: string;
    email?: string;
  }) {
    const normalizedPhone = normalizeIndianMobile(params.phone);
    if (!normalizedPhone) {
      throw new AppError(400, 'INVALID_PHONE', 'Enter a valid 10-digit Indian mobile number.');
    }
    const cleanName = params.name.trim();
    if (cleanName.length < 2) {
      throw new AppError(400, 'INVALID_NAME', 'Enter your full name.');
    }

    const existing = await this.repo.findPartnerByPhone(normalizedPhone);
    if (existing) {
      assertAccountCanAuthenticate(existing.accountStatus);
      return {
        partner: toPublicPartner(existing),
        message: 'Partner account already registered. Please sign in with OTP.',
      };
    }

    const created = await this.repo.createPartner({
      name: cleanName,
      phone: normalizedPhone,
      email: params.email?.trim() || undefined,
    });

    return {
      partner: toPublicPartner(created),
      message: 'Partner registration received. Verify your mobile number via OTP to continue.',
    };
  }

  async sendOtp(params: { phone: string }) {
    const normalizedPhone = normalizeIndianMobile(params.phone);
    if (!normalizedPhone) {
      throw new AppError(400, 'INVALID_PHONE', 'Enter a valid 10-digit Indian mobile number.');
    }

    const existingPartner = await this.repo.findPartnerByPhone(normalizedPhone);
    if (existingPartner) {
      assertAccountCanAuthenticate(existingPartner.accountStatus);
    }

    const nowMs = this.nowProvider();
    const latest = await this.repo.getLatestOtpChallenge(normalizedPhone);
    if (latest && latest.resendAvailableAt.getTime() > nowMs) {
      const remaining = Math.ceil((latest.resendAvailableAt.getTime() - nowMs) / 1000);
      throw new AppError(
        429,
        'COOLDOWN_ACTIVE',
        `Please wait ${remaining}s before requesting another OTP.`,
      );
    }

    const windowStart = new Date(nowMs - OTP_RATE_LIMIT_WINDOW_MS);
    const recentCount = await this.repo.countRecentOtpChallenges(normalizedPhone, windowStart);
    if (recentCount >= OTP_MAX_REQUESTS_PER_WINDOW) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Too many OTP requests. Please try again later.',
      );
    }

    const otp = generateSecureOtp(4);
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(nowMs + OTP_EXPIRY_SECONDS * 1000);
    const resendAvailableAt = new Date(nowMs + OTP_RESEND_COOLDOWN_SECONDS * 1000);

    await this.repo.createOtpChallenge({
      phone: normalizedPhone,
      otpHash,
      expiresAt,
      maxAttempts: OTP_MAX_ATTEMPTS,
      resendAvailableAt,
    });

    const smsResult = await this.smsProvider.sendOtp({
      phone: normalizedPhone,
      message: `Your Zisti Delivery Partner verification code is ${otp}. Valid for 2 minutes.`,
    });

    if (!smsResult.ok) {
      throw new AppError(503, 'SERVICE_UNAVAILABLE', smsResult.message);
    }

    return {
      message: 'OTP sent to your registered mobile number.',
      expiresInSeconds: OTP_EXPIRY_SECONDS,
    };
  }

  async verifyOtp(params: { phone: string; otp: string }) {
    const normalizedPhone = normalizeIndianMobile(params.phone);
    if (!normalizedPhone) {
      throw new AppError(400, 'INVALID_PHONE', 'Enter a valid 10-digit Indian mobile number.');
    }

    const cleanOtp = params.otp.trim();
    if (!/^\d{4}$/.test(cleanOtp)) {
      throw new AppError(400, 'INVALID_OTP_FORMAT', 'Enter a valid 4-digit OTP.');
    }

    const challenge = await this.repo.getLatestOtpChallenge(normalizedPhone);
    if (!challenge || challenge.verifiedAt) {
      throw new AppError(401, 'INVALID_OTP', 'No active OTP challenge found. Request a new OTP.');
    }

    const nowMs = this.nowProvider();
    if (challenge.expiresAt.getTime() <= nowMs) {
      throw new AppError(410, 'OTP_EXPIRED', 'This OTP has expired. Please request a new code.');
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      throw new AppError(
        429,
        'MAX_ATTEMPTS_EXCEEDED',
        'Maximum OTP attempts exceeded. Please request a new OTP.',
      );
    }

    const matches = verifyOtpHash(cleanOtp, challenge.otpHash);
    if (!matches) {
      const updated = await this.repo.incrementOtpAttempts(challenge.id);
      if (updated && updated.attempts >= updated.maxAttempts) {
        throw new AppError(
          429,
          'MAX_ATTEMPTS_EXCEEDED',
          'Maximum OTP attempts exceeded. Please request a new OTP.',
        );
      }
      throw new AppError(401, 'INVALID_OTP', 'Invalid OTP. Please check and try again.');
    }

    let partner = await this.repo.findPartnerByPhone(normalizedPhone);
    if (!partner) {
      partner = await this.repo.createPartner({
        name: 'Delivery Partner',
        phone: normalizedPhone,
      });
    }

    assertAccountCanAuthenticate(partner.accountStatus);
    await this.repo.markOtpVerified(challenge.id);

    const refreshToken = generateRefreshToken();
    const session = await this.repo.createSession({
      partnerId: partner.id,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt: new Date(nowMs + REFRESH_TOKEN_TTL_MS),
    });

    const accessToken = signAccessToken(
      {
        sub: partner.id,
        role: 'PARTNER',
        accountStatus: partner.accountStatus,
        sessionId: session.id,
      },
      this.config.jwtSecret,
      ACCESS_TOKEN_TTL_SECONDS,
    );

    return {
      verified: true,
      accessToken,
      refreshToken,
      expiresAt: new Date(nowMs + ACCESS_TOKEN_TTL_SECONDS * 1000).toISOString(),
      partner: toPublicPartner(partner),
    };
  }

  async refreshSession(params: { refreshToken: string }) {
    const raw = params.refreshToken.trim();
    if (!raw) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Refresh token is required.');
    }

    const session = await this.repo.findSessionByRefreshHash(hashToken(raw));
    const nowMs = this.nowProvider();
    if (!session || session.revokedAt || session.expiresAt.getTime() <= nowMs) {
      throw new AppError(401, 'UNAUTHORIZED', 'Session expired or revoked. Please sign in again.');
    }

    const partner = await this.repo.findPartnerById(session.partnerId);
    if (!partner) {
      await this.repo.revokeSession(session.id);
      throw new AppError(401, 'UNAUTHORIZED', 'Partner account not found.');
    }

    assertAccountCanAuthenticate(partner.accountStatus);

    const nextRefreshToken = generateRefreshToken();
    const rotated = await this.repo.rotateSession(
      session.id,
      hashToken(nextRefreshToken),
      new Date(nowMs + REFRESH_TOKEN_TTL_MS),
    );
    if (!rotated) {
      throw new AppError(401, 'UNAUTHORIZED', 'Session is no longer active.');
    }

    const accessToken = signAccessToken(
      {
        sub: partner.id,
        role: 'PARTNER',
        accountStatus: partner.accountStatus,
        sessionId: session.id,
      },
      this.config.jwtSecret,
      ACCESS_TOKEN_TTL_SECONDS,
    );

    return {
      accessToken,
      refreshToken: nextRefreshToken,
      expiresAt: new Date(nowMs + ACCESS_TOKEN_TTL_SECONDS * 1000).toISOString(),
      partner: toPublicPartner(partner),
    };
  }

  async logout(params: { sessionId: string }) {
    await this.repo.revokeSession(params.sessionId);
    return { message: 'Logged out successfully.' };
  }

  async requestRecovery(params: { identifier: string }) {
    const trimmed = params.identifier.trim();
    const normalizedPhone = normalizeIndianMobile(trimmed);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);

    if (!normalizedPhone && !isEmail) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Enter a valid Indian mobile number or email address.',
      );
    }

    const nowMs = this.nowProvider();
    const lookupKey = normalizedPhone ?? trimmed.toLowerCase();
    const latest = await this.repo.getLatestOtpChallenge(lookupKey);
    if (latest && latest.resendAvailableAt.getTime() > nowMs) {
      const remaining = Math.ceil((latest.resendAvailableAt.getTime() - nowMs) / 1000);
      throw new AppError(
        429,
        'COOLDOWN_ACTIVE',
        `Please wait ${remaining}s before requesting another recovery attempt.`,
      );
    }

    const recentCount = await this.repo.countRecentOtpChallenges(
      lookupKey,
      new Date(nowMs - OTP_RATE_LIMIT_WINDOW_MS),
    );
    if (recentCount >= OTP_MAX_REQUESTS_PER_WINDOW) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Too many recovery requests. Please try again later.',
      );
    }

    const partner = normalizedPhone
      ? await this.repo.findPartnerByPhone(normalizedPhone)
      : null;

    if (partner && partner.accountStatus !== 'SUSPENDED' && partner.accountStatus !== 'REJECTED') {
      const otp = generateSecureOtp(4);
      await this.repo.createOtpChallenge({
        phone: normalizedPhone!,
        otpHash: hashOtp(otp),
        expiresAt: new Date(nowMs + OTP_EXPIRY_SECONDS * 1000),
        maxAttempts: OTP_MAX_ATTEMPTS,
        resendAvailableAt: new Date(nowMs + OTP_RESEND_COOLDOWN_SECONDS * 1000),
      });

      const smsRes = await this.smsProvider.sendOtp({
        phone: normalizedPhone!,
        message: `Your Zisti Delivery Partner recovery OTP is ${otp}. Valid for 2 minutes.`,
      });
      if (!smsRes.ok) {
        throw new AppError(503, 'SERVICE_UNAVAILABLE', smsRes.message);
      }
    } else if (normalizedPhone) {
      // Fail closed if SMS provider is unconfigured, without revealing registration status
      const probe = await this.smsProvider.sendOtp({
        phone: normalizedPhone,
        message: '',
      });
      if (!probe.ok && probe.code === 'SERVICE_UNAVAILABLE') {
        throw new AppError(503, 'SERVICE_UNAVAILABLE', probe.message);
      }
    }

    return {
      message:
        'If an eligible partner account matches that contact, recovery instructions have been sent.',
    };
  }

  async getSession(params: { partnerId: string; sessionId: string }) {
    const session = await this.repo.findSessionById(params.sessionId);
    const nowMs = this.nowProvider();
    if (!session || session.revokedAt || session.expiresAt.getTime() <= nowMs) {
      throw new AppError(401, 'UNAUTHORIZED', 'Session expired or revoked.');
    }

    const partner = await this.repo.findPartnerById(params.partnerId);
    if (!partner) {
      throw new AppError(401, 'UNAUTHORIZED', 'Partner account not found.');
    }

    assertAccountCanAuthenticate(partner.accountStatus);
    return {
      partner: toPublicPartner(partner),
      session: {
        id: session.id,
        expiresAt: session.expiresAt.toISOString(),
      },
    };
  }
}
