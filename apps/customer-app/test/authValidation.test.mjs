import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  OTP_EXPIRY_SECONDS,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  canRequestOtp,
  createEmptyOtpSession,
  evaluateLocalOtpAttempt,
  isValidEmail,
  isValidIndianMobile,
  isValidOtpCode,
  normalizeIndianMobile,
  sanitizeOtpInput,
  sanitizePhoneDigits,
  startOtpSession,
} from '../utils/authValidation.ts';

describe('Zisti Auth & Indian Mobile OTP Validation', () => {
  it('validates and normalizes valid Indian mobile numbers (6-9 start, 10 digits)', () => {
    assert.equal(isValidIndianMobile('9876543210'), true);
    assert.equal(isValidIndianMobile('6000000001'), true);
    assert.equal(isValidIndianMobile('+91 98765 43210'), true);
    assert.equal(isValidIndianMobile('09876543210'), true);
    assert.equal(normalizeIndianMobile('+919876543210'), '+91 9876543210');
    assert.equal(sanitizePhoneDigits('+91 98765-43210'), '9876543210');
  });

  it('rejects invalid Indian mobile numbers and bad emails', () => {
    assert.equal(isValidIndianMobile('5876543210'), false);
    assert.equal(isValidIndianMobile('1234567890'), false);
    assert.equal(isValidIndianMobile('987654321'), false);
    assert.equal(isValidIndianMobile('98765432101'), false);
    assert.equal(normalizeIndianMobile('5123456789'), null);

    assert.equal(isValidEmail('rahul@gmail.com'), true);
    assert.equal(isValidEmail('invalid-email'), false);
    assert.equal(isValidEmail('a@b'), false);
  });

  it('validates 4-digit numeric OTP format and sanitizes pasted input', () => {
    assert.equal(isValidOtpCode('4821'), true);
    assert.equal(isValidOtpCode('0000'), true);
    assert.equal(isValidOtpCode('482'), false);
    assert.equal(isValidOtpCode('48a1'), false);
    assert.equal(isValidOtpCode('48219'), false);
    assert.equal(sanitizeOtpInput('OTP is 48-21!'), '4821');
  });

  it('blocks repeated OTP requests during the 30s cooldown window', () => {
    const start = 1_700_000_000_000;
    const session = startOtpSession('+91 9876543210', start);

    const blocked = canRequestOtp(session, '+91 9876543210', start + 10_000);
    assert.equal(blocked.allowed, false);
    if (!blocked.allowed) {
      assert.equal(blocked.cooldownRemainingSeconds, OTP_RESEND_COOLDOWN_SECONDS - 10);
    }

    const allowedAfterCooldown = canRequestOtp(
      session,
      '+91 9876543210',
      start + OTP_RESEND_COOLDOWN_SECONDS * 1000
    );
    assert.equal(allowedAfterCooldown.allowed, true);
  });

  it('rejects expired OTP even when code matches', () => {
    const start = 1_700_000_000_000;
    const session = startOtpSession('+91 9876543210', start);

    const expiredResult = evaluateLocalOtpAttempt(
      session,
      '4821',
      '4821',
      start + (OTP_EXPIRY_SECONDS + 1) * 1000
    );

    assert.equal(expiredResult.result.ok, false);
    assert.equal(expiredResult.result.errorCode, 'OTP_EXPIRED');
    assert.equal(expiredResult.nextSession.verified, false);
  });

  it('locks verification after maximum incorrect attempts', () => {
    const start = 1_700_000_000_000;
    let session = startOtpSession('+91 9876543210', start);

    for (let i = 1; i < OTP_MAX_ATTEMPTS; i++) {
      const attempt = evaluateLocalOtpAttempt(session, '1111', '4821', start + i * 1000);
      assert.equal(attempt.result.ok, false);
      assert.equal(attempt.result.errorCode, 'INVALID_OTP');
      assert.equal(attempt.result.remainingAttempts, OTP_MAX_ATTEMPTS - i);
      session = attempt.nextSession;
    }

    const finalWrong = evaluateLocalOtpAttempt(session, '1111', '4821', start + 10_000);
    assert.equal(finalWrong.result.ok, false);
    assert.equal(finalWrong.result.errorCode, 'MAX_ATTEMPTS_EXCEEDED');

    const evenCorrectBlocked = evaluateLocalOtpAttempt(
      finalWrong.nextSession,
      '4821',
      '4821',
      start + 11_000
    );
    assert.equal(evenCorrectBlocked.result.ok, false);
    assert.equal(evenCorrectBlocked.result.errorCode, 'MAX_ATTEMPTS_EXCEEDED');
  });

  it('never bypasses OTP when expectedCode is null (production without backend API)', () => {
    const start = 1_700_000_000_000;
    const session = startOtpSession('+91 9876543210', start);

    const res = evaluateLocalOtpAttempt(session, '4821', null, start + 1000);
    assert.equal(res.result.ok, false);
    assert.equal(res.result.errorCode, 'SERVICE_UNAVAILABLE');
    assert.equal(res.result.retryable, true);
    assert.equal(createEmptyOtpSession().sentAt, null);
  });
});
