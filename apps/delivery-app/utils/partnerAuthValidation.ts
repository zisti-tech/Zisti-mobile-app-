export const PARTNER_OTP_LENGTH = 4;
export const PARTNER_OTP_RESEND_COOLDOWN_SECONDS = 30;
export const PARTNER_OTP_EXPIRY_SECONDS = 120;
export const PARTNER_OTP_MAX_ATTEMPTS = 5;

export type PartnerAccountStatus =
  | 'REGISTERED'
  | 'DOCUMENTS_PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export type PartnerAuthErrorCode =
  | 'INVALID_PHONE'
  | 'INVALID_EMAIL'
  | 'INVALID_NAME'
  | 'COOLDOWN_ACTIVE'
  | 'OTP_EXPIRED'
  | 'MAX_ATTEMPTS_EXCEEDED'
  | 'INVALID_OTP_FORMAT'
  | 'INVALID_OTP'
  | 'REQUEST_IN_PROGRESS'
  | 'NETWORK_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'UNAUTHORIZED';

export interface PartnerAuthActionResult {
  ok: boolean;
  errorCode?: PartnerAuthErrorCode;
  message?: string;
  retryable?: boolean;
  cooldownRemainingSeconds?: number;
  remainingAttempts?: number;
}

export interface PartnerOtpSessionState {
  phone: string;
  sentAt: number | null;
  expiresAt: number | null;
  cooldownUntil: number | null;
  attempts: number;
  maxAttempts: number;
}

export function createEmptyPartnerOtpSession(): PartnerOtpSessionState {
  return {
    phone: '',
    sentAt: null,
    expiresAt: null,
    cooldownUntil: null,
    attempts: 0,
    maxAttempts: PARTNER_OTP_MAX_ATTEMPTS,
  };
}

export function sanitizePhoneDigits(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function extractTenDigitIndianMobile(input: string): string | null {
  const digits = input.trim().replace(/\D/g, '');
  let normalized = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    normalized = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    normalized = digits.slice(1);
  }
  return /^[6-9]\d{9}$/.test(normalized) ? normalized : null;
}

export function isValidIndianMobile(input: string): boolean {
  return extractTenDigitIndianMobile(input) !== null;
}

export function normalizeIndianMobile(input: string): string | null {
  const tenDigits = extractTenDigitIndianMobile(input);
  return tenDigits ? `+91 ${tenDigits}` : null;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function sanitizeOtpInput(
  input: string,
  maxLength: number = PARTNER_OTP_LENGTH
): string {
  return input.replace(/\D/g, '').slice(0, maxLength);
}

export function isValidOtpCode(otp: string): boolean {
  return /^\d{4}$/.test(otp.trim());
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getCooldownRemainingSeconds(
  cooldownUntil: number | null,
  now: number = Date.now()
): number {
  if (!cooldownUntil || now >= cooldownUntil) return 0;
  return Math.ceil((cooldownUntil - now) / 1000);
}

export function getExpiryRemainingSeconds(
  expiresAt: number | null,
  now: number = Date.now()
): number {
  if (!expiresAt || now >= expiresAt) return 0;
  return Math.ceil((expiresAt - now) / 1000);
}

export function canRequestOtp(
  session: PartnerOtpSessionState,
  normalizedPhone: string,
  now: number = Date.now()
): { allowed: true } | { allowed: false; cooldownRemainingSeconds: number; message: string } {
  if (session.phone === normalizedPhone && session.cooldownUntil && now < session.cooldownUntil) {
    const remaining = getCooldownRemainingSeconds(session.cooldownUntil, now);
    return {
      allowed: false,
      cooldownRemainingSeconds: remaining,
      message: `Please wait ${remaining}s before requesting a new OTP.`,
    };
  }
  return { allowed: true };
}

export function startPartnerOtpSession(
  normalizedPhone: string,
  now: number = Date.now()
): PartnerOtpSessionState {
  return {
    phone: normalizedPhone,
    sentAt: now,
    expiresAt: now + PARTNER_OTP_EXPIRY_SECONDS * 1000,
    cooldownUntil: now + PARTNER_OTP_RESEND_COOLDOWN_SECONDS * 1000,
    attempts: 0,
    maxAttempts: PARTNER_OTP_MAX_ATTEMPTS,
  };
}

/**
 * Only APPROVED partners may go online or accept delivery assignments.
 */
export function canPartnerGoOnDuty(
  status: PartnerAccountStatus | null | undefined
): boolean {
  return status === 'APPROVED';
}

export function getPartnerApprovalCopy(status: PartnerAccountStatus): {
  title: string;
  description: string;
  tone: 'info' | 'warning' | 'danger' | 'success';
} {
  switch (status) {
    case 'REGISTERED':
      return {
        title: 'Registration Received',
        description:
          'Your partner account is registered. Complete document onboarding once the verification flow is enabled.',
        tone: 'info',
      };
    case 'DOCUMENTS_PENDING':
      return {
        title: 'Documents Pending',
        description:
          'Required KYC and vehicle documents must be submitted and verified before you can go online.',
        tone: 'warning',
      };
    case 'UNDER_REVIEW':
      return {
        title: 'Application Under Review',
        description:
          'Our onboarding team is reviewing your partner profile. You will be able to go online once approved.',
        tone: 'info',
      };
    case 'APPROVED':
      return {
        title: 'Account Approved',
        description: 'Your partner account is active and ready for deliveries.',
        tone: 'success',
      };
    case 'REJECTED':
      return {
        title: 'Application Not Approved',
        description:
          'Your partner application was rejected. Contact Zisti Partner Support for details.',
        tone: 'danger',
      };
    case 'SUSPENDED':
      return {
        title: 'Account Suspended',
        description:
          'Your partner account is currently suspended and cannot accept delivery assignments.',
        tone: 'danger',
      };
  }
}
