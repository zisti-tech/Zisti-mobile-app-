export const OTP_LENGTH = 4;
export const MIN_PASSWORD_LENGTH = 8;
export const OTP_RESEND_COOLDOWN_SECONDS = 30;
export const OTP_EXPIRY_SECONDS = 120;
export const OTP_MAX_ATTEMPTS = 5;

export type AuthErrorCode =
  | 'INVALID_PHONE'
  | 'INVALID_EMAIL'
  | 'INVALID_PASSWORD'
  | 'COOLDOWN_ACTIVE'
  | 'OTP_EXPIRED'
  | 'MAX_ATTEMPTS_EXCEEDED'
  | 'INVALID_OTP_FORMAT'
  | 'INVALID_OTP'
  | 'REQUEST_IN_PROGRESS'
  | 'NETWORK_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'UNAUTHORIZED';

export interface AuthActionResult {
  ok: boolean;
  errorCode?: AuthErrorCode;
  message?: string;
  retryable?: boolean;
  requiresOtp?: boolean;
  cooldownRemainingSeconds?: number;
  remainingAttempts?: number;
}

export interface OtpSessionState {
  phone: string;
  sentAt: number | null;
  expiresAt: number | null;
  cooldownUntil: number | null;
  attempts: number;
  maxAttempts: number;
  verified: boolean;
}

export function createEmptyOtpSession(): OtpSessionState {
  return {
    phone: '',
    sentAt: null,
    expiresAt: null,
    cooldownUntil: null,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    verified: false,
  };
}

/**
 * Normalizes user input into raw 10-digit Indian mobile digits during typing.
 * Strips non-digit characters and handles pasted +91/91 or leading 0 prefixes.
 */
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

/**
 * Extracts a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.
 */
export function extractTenDigitIndianMobile(input: string): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, '');
  let normalized = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    normalized = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    normalized = digits.slice(1);
  }
  if (/^[6-9]\d{9}$/.test(normalized)) {
    return normalized;
  }
  return null;
}

export function isValidIndianMobile(input: string): boolean {
  return extractTenDigitIndianMobile(input) !== null;
}

export function normalizeIndianMobile(input: string): string | null {
  const tenDigits = extractTenDigitIndianMobile(input);
  return tenDigits ? `+91 ${tenDigits}` : null;
}

export function sanitizeOtpInput(input: string, maxLength: number = OTP_LENGTH): string {
  return input.replace(/\D/g, '').slice(0, maxLength);
}

export function isValidOtpCode(otp: string): boolean {
  return /^\d{4}$/.test(otp.trim());
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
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
  session: OtpSessionState,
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

export function startOtpSession(
  normalizedPhone: string,
  now: number = Date.now()
): OtpSessionState {
  return {
    phone: normalizedPhone,
    sentAt: now,
    expiresAt: now + OTP_EXPIRY_SECONDS * 1000,
    cooldownUntil: now + OTP_RESEND_COOLDOWN_SECONDS * 1000,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    verified: false,
  };
}

export function evaluateLocalOtpAttempt(
  session: OtpSessionState,
  otp: string,
  expectedCode: string | null,
  now: number = Date.now()
): { nextSession: OtpSessionState; result: AuthActionResult } {
  const cleanedOtp = otp.trim();
  if (!isValidOtpCode(cleanedOtp)) {
    return {
      nextSession: session,
      result: {
        ok: false,
        errorCode: 'INVALID_OTP_FORMAT',
        message: 'Please enter a valid 4-digit numeric verification code.',
      },
    };
  }

  if (!session.sentAt || !session.expiresAt || now > session.expiresAt) {
    return {
      nextSession: session,
      result: {
        ok: false,
        errorCode: 'OTP_EXPIRED',
        message: 'Your OTP has expired. Please tap Resend OTP to get a new code.',
      },
    };
  }

  if (session.attempts >= session.maxAttempts) {
    return {
      nextSession: session,
      result: {
        ok: false,
        errorCode: 'MAX_ATTEMPTS_EXCEEDED',
        message: 'Maximum verification attempts reached. Please request a new OTP.',
        remainingAttempts: 0,
      },
    };
  }

  if (!expectedCode) {
    return {
      nextSession: session,
      result: {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        retryable: true,
        message:
          'OTP verification service is not configured. Please check your connection and try again.',
      },
    };
  }

  if (cleanedOtp === expectedCode) {
    return {
      nextSession: {
        ...session,
        verified: true,
      },
      result: { ok: true },
    };
  }

  const nextAttempts = session.attempts + 1;
  const remainingAttempts = Math.max(0, session.maxAttempts - nextAttempts);
  const nextSession: OtpSessionState = {
    ...session,
    attempts: nextAttempts,
  };

  if (remainingAttempts === 0) {
    return {
      nextSession,
      result: {
        ok: false,
        errorCode: 'MAX_ATTEMPTS_EXCEEDED',
        message: 'Too many incorrect attempts. Please request a new OTP.',
        remainingAttempts: 0,
      },
    };
  }

  return {
    nextSession,
    result: {
      ok: false,
      errorCode: 'INVALID_OTP',
      message: `Incorrect OTP. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining.`,
      remainingAttempts,
    },
  };
}
