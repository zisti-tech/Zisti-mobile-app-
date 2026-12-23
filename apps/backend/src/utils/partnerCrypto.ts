import crypto from 'node:crypto';
import { AppError } from '../types/errors';

export type PartnerAccountStatus =
  | 'REGISTERED'
  | 'DOCUMENTS_PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export interface AccessTokenPayload {
  sub: string;
  role: 'PARTNER' | 'ADMIN';
  accountStatus: PartnerAccountStatus;
  sessionId: string;
  iat: number;
  exp: number;
}

export function generateSecureOtp(length: number = 4): string {
  const max = 10 ** length;
  return crypto.randomInt(0, max).toString().padStart(length, '0');
}

export function hashOtp(otp: string, salt: string = crypto.randomBytes(16).toString('hex')): string {
  const derived = crypto.scryptSync(otp, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyOtpHash(otp: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const actual = crypto.scryptSync(otp, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function hashPassword(
  password: string,
  salt: string = crypto.randomBytes(16).toString('hex'),
): string {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signAccessToken(
  claims: Omit<AccessTokenPayload, 'iat' | 'exp'>,
  secret: string,
  ttlSeconds: number = 900,
): string {
  if (!secret || secret.length < 32) {
    throw new AppError(
      503,
      'AUTH_CONFIG_UNAVAILABLE',
      'Authentication signing key is not configured.',
    );
  }
  const now = Math.floor(Date.now() / 1000);
  const payload: AccessTokenPayload = {
    ...claims,
    iat: now,
    exp: now + ttlSeconds,
  };
  const headerSegment = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadSegment = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${headerSegment}.${payloadSegment}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${signature}`;
}

export function verifyAccessToken(token: string, secret: string): AccessTokenPayload {
  if (!secret || secret.length < 32) {
    throw new AppError(
      503,
      'AUTH_CONFIG_UNAVAILABLE',
      'Authentication verification key is not configured.',
    );
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid access token.');
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${headerSeg}.${payloadSeg}`)
    .digest();

  const actualSig = Buffer.from(sigSeg, 'base64url');
  if (
    actualSig.length !== expectedSig.length ||
    !crypto.timingSafeEqual(actualSig, expectedSig)
  ) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid access token signature.');
  }

  let payload: AccessTokenPayload;
  try {
    payload = JSON.parse(base64UrlDecode(payloadSeg)) as AccessTokenPayload;
  } catch {
    throw new AppError(401, 'UNAUTHORIZED', 'Malformed access token payload.');
  }

  const now = Math.floor(Date.now() / 1000);
  if (!payload.sub || !payload.sessionId || typeof payload.exp !== 'number' || payload.exp <= now) {
    throw new AppError(401, 'UNAUTHORIZED', 'Access token has expired.');
  }

  return payload;
}
