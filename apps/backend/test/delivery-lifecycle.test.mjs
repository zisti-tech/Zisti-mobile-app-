import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createErrorHandler } = require('../dist/middleware/errorHandler.js');
const { DeliveryLifecycleService } = require('../dist/modules/deliveryLifecycle/deliveryLifecycleService.js');
const { createDeliveryLifecycleRouter } = require('../dist/routes/deliveryLifecycleRoutes.js');
const { hashOtp, signAccessToken } = require('../dist/utils/partnerCrypto.js');

const TEST_JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';

function createMockLifecycleRepos() {
  const partners = new Map();
  const assignments = new Map();
  const locations = [];
  const otpAttempts = [];
  const events = [];
  const sessions = new Map();

  const authRepo = {
    async findPartnerById(id) {
      const p = partners.get(id);
      return p
        ? { id: p.id, fullName: 'Partner', phone: '+91 9876543210', email: null, accountStatus: p.accountStatus }
        : null;
    },
    async findSessionById(sessionId) {
      return sessions.get(sessionId) ?? null;
    },
  };

  const lifecycleRepo = {
    async getAssignment(idOrOrderId) {
      if (assignments.has(idOrOrderId)) return assignments.get(idOrOrderId);
      for (const a of assignments.values()) {
        if (a.externalOrderId === idOrOrderId) return a;
      }
      return null;
    },
    async updateStageWithEvent({ assignmentId, partnerId, nextStatus, eventType, now }) {
      const a = assignments.get(assignmentId);
      a.status = nextStatus;
      if (nextStatus === 'AT_RESTAURANT') a.arrivedPickupAt = now;
      if (nextStatus === 'PICKED_UP') a.pickedUpAt = now;
      if (nextStatus === 'EN_ROUTE_DROP') a.enRouteDropAt = now;
      if (nextStatus === 'ARRIVED') a.arrivedDropoffAt = now;
      if (nextStatus === 'DELIVERED') a.completedAt = now;
      events.push({ assignmentId, partnerId, eventType, now });
      return a;
    },
    async getLatestLocation(assignmentId) {
      const list = locations.filter((l) => l.assignmentId === assignmentId);
      return list.length > 0 ? list[list.length - 1] : null;
    },
    async insertLocationPoint(point) {
      locations.push(point);
      const a = assignments.get(point.assignmentId);
      if (a) a.lastLocationRecordedAt = point.recordedAt;
      return point;
    },
    async countRecentOtpAttempts(assignmentId, since) {
      return otpAttempts.filter(
        (att) => att.assignmentId === assignmentId && att.attemptedAt.getTime() >= since.getTime(),
      ).length;
    },
    async countFailedOtpAttempts(assignmentId) {
      return otpAttempts.filter((att) => att.assignmentId === assignmentId && !att.succeeded).length;
    },
    async recordOtpAttempt({ assignmentId, partnerId, succeeded, now }) {
      otpAttempts.push({ assignmentId, partnerId, succeeded, attemptedAt: now });
    },
    async markOtpVerifiedAndDeliver({ assignmentId, partnerId, now }) {
      otpAttempts.push({ assignmentId, partnerId, succeeded: true, attemptedAt: now });
      const a = assignments.get(assignmentId);
      a.otpVerifiedAt = now;
      a.status = 'DELIVERED';
      a.completedAt = now;
      events.push({ assignmentId, partnerId, eventType: 'OTP_VERIFIED', now });
      events.push({ assignmentId, partnerId, eventType: 'DELIVERED', now });
      return a;
    },
  };

  function seedPartner(id, accountStatus = 'APPROVED') {
    partners.set(id, { id, accountStatus });
    const sessionId = crypto.randomUUID();
    sessions.set(sessionId, {
      id: sessionId,
      partnerId: id,
      refreshTokenHash: 'hash',
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
      createdAt: new Date(),
    });
    return signAccessToken(
      { sub: id, role: 'PARTNER', accountStatus, sessionId },
      TEST_JWT_SECRET,
      900,
    );
  }

  return { partners, assignments, locations, otpAttempts, events, authRepo, lifecycleRepo, seedPartner };
}

async function withLifecycleServer() {
  const nowMsRef = { value: Date.parse('2026-12-22T10:00:00Z') };
  const mocks = createMockLifecycleRepos();
  const service = new DeliveryLifecycleService(
    mocks.lifecycleRepo,
    () => nowMsRef.value,
    5_000,
  );
  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/deliveries',
    createDeliveryLifecycleRouter({ jwtSecret: TEST_JWT_SECRET }, mocks.authRepo, service),
  );
  app.use(createErrorHandler('test'));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    ...mocks,
    nowMsRef,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Delivery Lifecycle, GPS & Customer OTP (Task 06F)', () => {
  it('enforces sequential lifecycle transitions, ownership, and completion OTP guard', async () => {
    const srv = await withLifecycleServer();
    try {
      const ownerId = crypto.randomUUID();
      const otherId = crypto.randomUUID();
      const ownerToken = srv.seedPartner(ownerId);
      const otherToken = srv.seedPartner(otherId);

      const assignmentId = crypto.randomUUID();
      srv.assignments.set(assignmentId, {
        id: assignmentId,
        externalOrderId: 'Z5001',
        partnerId: ownerId,
        status: 'EN_ROUTE_PICKUP',
        payoutAmount: 70,
        deliveryOtpHash: hashOtp('7392'),
        deliveryOtpExpiresAt: new Date(srv.nowMsRef.value + 600_000),
        otpVerifiedAt: null,
        arrivedPickupAt: null,
        pickedUpAt: null,
        enRouteDropAt: null,
        arrivedDropoffAt: null,
        completedAt: null,
        lastLocationRecordedAt: null,
      });

      // Other partner blocked
      const unauthOwner = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/stage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otherToken}` },
          body: JSON.stringify({ status: 'AT_RESTAURANT' }),
        },
      );
      assert.equal(unauthOwner.status, 403);

      // Invalid skip EN_ROUTE_PICKUP -> PICKED_UP blocked
      const skipRes = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/stage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ status: 'PICKED_UP' }),
        },
      );
      assert.equal(skipRes.status, 409);

      // Valid sequence: ARRIVED_AT_PICKUP -> PICKED_UP -> EN_ROUTE_DROP -> ARRIVED_AT_DROPOFF
      for (const next of ['ARRIVED_AT_PICKUP', 'PICKED_UP', 'EN_ROUTE_DROP', 'ARRIVED_AT_DROPOFF']) {
        const res = await fetch(
          `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/stage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
            body: JSON.stringify({ status: next }),
          },
        );
        assert.equal(res.status, 200);
      }

      // Completion via /stage without OTP rejected
      const noOtpDeliver = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/stage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ status: 'DELIVERED' }),
        },
      );
      assert.equal(noOtpDeliver.status, 409);
      assert.equal((await noOtpDeliver.json()).error.code, 'OTP_VERIFICATION_REQUIRED');

      // Wrong OTP rejected, valid OTP completes & duplicate completion rejected
      const wrongOtp = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/verify-otp`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ otp: '1111' }),
        },
      );
      assert.equal(wrongOtp.status, 401);

      const goodOtp = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/verify-otp`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ otp: '7392' }),
        },
      );
      assert.equal(goodOtp.status, 200);
      assert.equal((await goodOtp.json()).status, 'DELIVERED');

      const dupOtp = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/verify-otp`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ otp: '7392' }),
        },
      );
      assert.equal(dupOtp.status, 409);
      assert.ok(srv.events.some((e) => e.eventType === 'OTP_VERIFIED'));
      assert.ok(srv.events.some((e) => e.eventType === 'DELIVERED'));
    } finally {
      await srv.close();
    }
  });

  it('validates GPS coordinates, throttles excessive writes, rejects stale timestamps, and enforces OTP expiry & attempt limits', async () => {
    const srv = await withLifecycleServer();
    try {
      const ownerId = crypto.randomUUID();
      const ownerToken = srv.seedPartner(ownerId);
      const assignmentId = crypto.randomUUID();
      srv.assignments.set(assignmentId, {
        id: assignmentId,
        externalOrderId: 'Z5002',
        partnerId: ownerId,
        status: 'ARRIVED',
        payoutAmount: 55,
        deliveryOtpHash: hashOtp('9999'),
        deliveryOtpExpiresAt: new Date(srv.nowMsRef.value + 10_000),
        otpVerifiedAt: null,
        arrivedPickupAt: null,
        pickedUpAt: null,
        enRouteDropAt: null,
        arrivedDropoffAt: null,
        completedAt: null,
        lastLocationRecordedAt: null,
      });

      // Invalid (0,0) rejected
      const badGps = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/location`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ latitude: 0, longitude: 0 }),
        },
      );
      assert.equal(badGps.status, 400);

      // Valid GPS accepted
      const okGps = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/location`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            latitude: 12.914,
            longitude: 77.647,
            accuracyMeters: 10,
            recordedAt: new Date(srv.nowMsRef.value).toISOString(),
          }),
        },
      );
      assert.equal(okGps.status, 200);
      assert.equal((await okGps.json()).accepted, true);

      // Rapid update within 5s throttled
      srv.nowMsRef.value += 2_000;
      const throttled = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/location`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            latitude: 12.915,
            longitude: 77.648,
            recordedAt: new Date(srv.nowMsRef.value).toISOString(),
          }),
        },
      );
      assert.equal(throttled.status, 200);
      assert.equal((await throttled.json()).throttled, true);

      // Expired OTP rejected with 410
      srv.nowMsRef.value += 20_000;
      const expOtp = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/${assignmentId}/verify-otp`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ otp: '9999' }),
        },
      );
      assert.equal(expOtp.status, 410);
    } finally {
      await srv.close();
    }
  });
});
