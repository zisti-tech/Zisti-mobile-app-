import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createErrorHandler } = require('../dist/middleware/errorHandler.js');
const { createPartnerAuthMiddleware, requireApprovedPartner } = require('../dist/middleware/partnerAuthMiddleware.js');
const { PartnerAuthService } = require('../dist/modules/partnerAuth/partnerAuthService.js');
const { createPartnerAuthRouter } = require('../dist/routes/partnerAuthRoutes.js');
const { createSmsProvider } = require('../dist/services/smsProvider.js');
const {
  generateSecureOtp,
  hashOtp,
  verifyOtpHash,
  signAccessToken,
} = require('../dist/utils/partnerCrypto.js');

const TEST_JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';

function createInMemoryAuthRepo() {
  const partners = new Map();
  const challenges = [];
  const sessions = new Map();

  return {
    partners,
    challenges,
    sessions,
    async findPartnerByPhone(phone) {
      for (const p of partners.values()) {
        if (p.phone === phone) return p;
      }
      return null;
    },
    async findPartnerById(id) {
      return partners.get(id) ?? null;
    },
    async createPartner({ name, phone, email }) {
      const record = {
        id: crypto.randomUUID(),
        fullName: name,
        phone,
        email: email ?? null,
        accountStatus: 'REGISTERED',
      };
      partners.set(record.id, record);
      return record;
    },
    async getLatestOtpChallenge(phone) {
      const list = challenges.filter((c) => c.phone === phone);
      return list.length > 0 ? list[list.length - 1] : null;
    },
    async countRecentOtpChallenges(phone, since) {
      return challenges.filter(
        (c) => c.phone === phone && c.createdAt.getTime() >= since.getTime(),
      ).length;
    },
    async createOtpChallenge({ phone, otpHash, expiresAt, maxAttempts, resendAvailableAt }) {
      const record = {
        id: crypto.randomUUID(),
        phone,
        otpHash,
        expiresAt,
        attempts: 0,
        maxAttempts,
        resendAvailableAt,
        verifiedAt: null,
        createdAt: new Date(),
      };
      challenges.push(record);
      return record;
    },
    async incrementOtpAttempts(id) {
      const found = challenges.find((c) => c.id === id);
      if (!found) return null;
      found.attempts += 1;
      return found;
    },
    async markOtpVerified(id) {
      const found = challenges.find((c) => c.id === id);
      if (found) found.verifiedAt = new Date();
    },
    async createSession({ partnerId, refreshTokenHash, expiresAt }) {
      const record = {
        id: crypto.randomUUID(),
        partnerId,
        refreshTokenHash,
        expiresAt,
        revokedAt: null,
        createdAt: new Date(),
      };
      sessions.set(record.id, record);
      return record;
    },
    async findSessionByRefreshHash(refreshTokenHash) {
      for (const s of sessions.values()) {
        if (s.refreshTokenHash === refreshTokenHash) return s;
      }
      return null;
    },
    async findSessionById(sessionId) {
      return sessions.get(sessionId) ?? null;
    },
    async rotateSession(sessionId, newRefreshTokenHash, newExpiresAt) {
      const s = sessions.get(sessionId);
      if (!s || s.revokedAt) return null;
      s.refreshTokenHash = newRefreshTokenHash;
      s.expiresAt = newExpiresAt;
      return s;
    },
    async revokeSession(sessionId) {
      const s = sessions.get(sessionId);
      if (s && !s.revokedAt) s.revokedAt = new Date();
    },
  };
}

async function withTestServer({ nowMsRef, smsProvider }) {
  const repo = createInMemoryAuthRepo();
  const authService = new PartnerAuthService(
    repo,
    smsProvider,
    { jwtSecret: TEST_JWT_SECRET },
    () => nowMsRef.value,
  );
  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/partner/auth',
    createPartnerAuthRouter({ jwtSecret: TEST_JWT_SECRET }, repo, authService),
  );
  app.get(
    '/api/v1/partner/duty-check',
    createPartnerAuthMiddleware({ jwtSecret: TEST_JWT_SECRET }, repo),
    requireApprovedPartner,
    (_req, res) => res.json({ ok: true }),
  );
  app.use(createErrorHandler('test'));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    repo,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Delivery Partner Authentication Backend (Task 06C)', () => {
  it('generates 4-digit OTPs and verifies scrypt hashes securely', () => {
    const otp = generateSecureOtp(4);
    assert.match(otp, /^\d{4}$/);
    const hashed = hashOtp(otp);
    assert.ok(!hashed.includes(otp));
    assert.equal(verifyOtpHash(otp, hashed), true);
    assert.equal(verifyOtpHash('0000' === otp ? '0001' : '0000', hashed), false);
  });

  it('fails safely with 503 SERVICE_UNAVAILABLE when SMS provider is unconfigured', async () => {
    const nowMsRef = { value: Date.parse('2026-12-22T10:00:00Z') };
    const sms = createSmsProvider({ smsProvider: '', smsProviderApiKey: '' });
    const srv = await withTestServer({ nowMsRef, smsProvider: sms });
    try {
      const res = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9876543210' }),
      });
      const body = await res.json();
      assert.equal(res.status, 503);
      assert.equal(body.error.code, 'SERVICE_UNAVAILABLE');
    } finally {
      await srv.close();
    }
  });

  it('validates Indian mobile numbers, cooldown, expiry, attempts, refresh rotation, logout, and status gating', async () => {
    const nowMsRef = { value: Date.parse('2026-12-22T10:00:00Z') };
    const sentMessages = [];
    const mockSms = {
      providerName: 'mock',
      async sendOtp({ phone, message }) {
        sentMessages.push({ phone, message });
        return { ok: true, providerMessageId: 'msg-1' };
      },
    };

    const srv = await withTestServer({ nowMsRef, smsProvider: mockSms });
    try {
      // 1. Invalid mobile number
      const invalidRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '12345' }),
      });
      assert.equal(invalidRes.status, 400);
      assert.equal((await invalidRes.json()).error.code, 'INVALID_PHONE');

      // 2. Valid mobile number sends OTP without returning OTP in response
      const sendRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9876543210' }),
      });
      assert.equal(sendRes.status, 200);
      const sendBody = await sendRes.json();
      assert.equal(sendBody.expiresInSeconds, 120);
      const otpMatch = sentMessages[0].message.match(/(\d{4})/);
      assert.ok(otpMatch);
      const actualOtp = otpMatch[1];
      assert.ok(!JSON.stringify(sendBody).includes(actualOtp));

      // 3. Resend cooldown enforced within 30s
      const cooldownRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '+91 9876543210' }),
      });
      assert.equal(cooldownRes.status, 429);
      assert.equal((await cooldownRes.json()).error.code, 'COOLDOWN_ACTIVE');

      // 4. Wrong OTP increments attempts and locks out at 5
      const wrongOtp = actualOtp === '0000' ? '0001' : '0000';
      for (let i = 0; i < 4; i++) {
        const badRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: '9876543210', otp: wrongOtp }),
        });
        assert.equal(badRes.status, 401);
      }
      const fifthBad = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9876543210', otp: wrongOtp }),
      });
      assert.equal(fifthBad.status, 429);
      assert.equal((await fifthBad.json()).error.code, 'MAX_ATTEMPTS_EXCEEDED');

      // 5. Advance 35s, request new OTP, advance 125s -> OTP_EXPIRED
      nowMsRef.value += 35_000;
      const sendRes2 = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9876543210' }),
      });
      assert.equal(sendRes2.status, 200);
      const otp2 = sentMessages[1].message.match(/(\d{4})/)[1];

      nowMsRef.value += 125_000;
      const expiredRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9876543210', otp: otp2 }),
      });
      assert.equal(expiredRes.status, 410);
      assert.equal((await expiredRes.json()).error.code, 'OTP_EXPIRED');

      // 6. Fresh OTP verifies and returns accessToken + refreshToken + REGISTERED partner
      const sendRes3 = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9876543210' }),
      });
      assert.equal(sendRes3.status, 200);
      const otp3 = sentMessages[2].message.match(/(\d{4})/)[1];

      const verifyRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9876543210', otp: otp3 }),
      });
      assert.equal(verifyRes.status, 200);
      const sessionData = await verifyRes.json();
      assert.equal(sessionData.verified, true);
      assert.equal(sessionData.partner.accountStatus, 'REGISTERED');
      assert.ok(sessionData.accessToken);
      assert.ok(sessionData.refreshToken);

      // 7. Non-APPROVED partner can access /session, but is blocked from operational duty route
      const sessionRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/session`, {
        headers: { Authorization: `Bearer ${sessionData.accessToken}` },
      });
      assert.equal(sessionRes.status, 200);

      const dutyBlocked = await fetch(`${srv.baseUrl}/api/v1/partner/duty-check`, {
        headers: { Authorization: `Bearer ${sessionData.accessToken}` },
      });
      assert.equal(dutyBlocked.status, 403);
      assert.equal((await dutyBlocked.json()).error.code, 'PARTNER_NOT_APPROVED');

      // 8. Refresh token rotates and invalidates old refresh token
      const refreshRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: sessionData.refreshToken }),
      });
      assert.equal(refreshRes.status, 200);
      const rotated = await refreshRes.json();
      assert.notEqual(rotated.refreshToken, sessionData.refreshToken);

      const replayRefresh = await fetch(`${srv.baseUrl}/api/v1/partner/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: sessionData.refreshToken }),
      });
      assert.equal(replayRefresh.status, 401);

      // 9. Logout revokes session; subsequent /session call fails
      const logoutRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${rotated.accessToken}` },
      });
      assert.equal(logoutRes.status, 200);

      const afterLogout = await fetch(`${srv.baseUrl}/api/v1/partner/auth/session`, {
        headers: { Authorization: `Bearer ${rotated.accessToken}` },
      });
      assert.equal(afterLogout.status, 401);

      // 10. Expired JWT token is rejected
      const expiredJwt = signAccessToken(
        {
          sub: sessionData.partner.id,
          role: 'PARTNER',
          accountStatus: 'APPROVED',
          sessionId: 'expired',
        },
        TEST_JWT_SECRET,
        -10,
      );
      const expiredJwtRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/session`, {
        headers: { Authorization: `Bearer ${expiredJwt}` },
      });
      assert.equal(expiredJwtRes.status, 401);
    } finally {
      await srv.close();
    }
  });

  it('handles partner account recovery securely without account enumeration (Task 06Q)', async () => {
    const nowMsRef = { value: Date.parse('2026-12-22T10:00:00Z') };

    // 1. Fails closed when SMS provider is unconfigured
    const unconfiguredSrv = await withTestServer({
      nowMsRef,
      smsProvider: {
        providerName: 'unconfigured',
        async sendOtp() {
          return {
            ok: false,
            code: 'SERVICE_UNAVAILABLE',
            message: 'SMS not configured',
          };
        },
      },
    });
    try {
      const failRes = await fetch(`${unconfiguredSrv.baseUrl}/api/v1/partner/auth/recovery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '9876543210' }),
      });
      assert.equal(failRes.status, 503);
      assert.equal((await failRes.json()).error.code, 'SERVICE_UNAVAILABLE');
    } finally {
      await unconfiguredSrv.close();
    }

    // 2. Configured SMS provider: validates input, never leaks existence, enforces cooldown
    const sentMessages = [];
    const srv = await withTestServer({
      nowMsRef,
      smsProvider: {
        providerName: 'mock',
        async sendOtp({ phone, message }) {
          sentMessages.push({ phone, message });
          return { ok: true, providerMessageId: 'rec-msg-1' };
        },
      },
    });
    try {
      const badRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/recovery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: 'abc' }),
      });
      assert.equal(badRes.status, 400);

      // Register partner 9876543210 first
      await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9876543210' }),
      });
      const otp = sentMessages[0].message.match(/(\d{4})/)[1];
      await fetch(`${srv.baseUrl}/api/v1/partner/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9876543210', otp }),
      });
      nowMsRef.value += 35_000;

      // Recovery for registered vs unregistered phones returns identical 200 response
      const regRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/recovery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '9876543210' }),
      });
      const unregRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/recovery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '9123456789' }),
      });
      assert.equal(regRes.status, 200);
      assert.equal(unregRes.status, 200);
      const regBody = await regRes.json();
      const unregBody = await unregRes.json();
      assert.ok(regBody.message);
      assert.equal(regBody.message, unregBody.message);

      // Cooldown enforced on repeated recovery request
      const cooldownRes = await fetch(`${srv.baseUrl}/api/v1/partner/auth/recovery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '9876543210' }),
      });
      assert.equal(cooldownRes.status, 429);
      assert.equal((await cooldownRes.json()).error.code, 'COOLDOWN_ACTIVE');
    } finally {
      await srv.close();
    }
  });
});
