import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createErrorHandler } = require('../dist/middleware/errorHandler.js');
const { PartnerNotificationService } = require('../dist/modules/partnerNotifications/partnerNotificationService.js');
const { createPartnerNotificationRouter } = require('../dist/routes/partnerNotificationRoutes.js');
const { createPushProvider } = require('../dist/services/pushProvider.js');
const { signAccessToken } = require('../dist/utils/partnerCrypto.js');

const TEST_JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';

function createMockNotificationRepos() {
  const partners = new Map();
  const tokens = new Map();
  const assignments = new Map();
  const notified = new Set();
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

  const notifRepo = {
    async upsertPushToken({ partnerId, pushToken, platform, deviceId }) {
      const rec = {
        id: crypto.randomUUID(),
        partnerId,
        pushToken,
        platform,
        deviceId: deviceId ?? null,
        isActive: true,
        lastSeenAt: new Date(),
      };
      tokens.set(pushToken, rec);
      return rec;
    },
    async removePushToken({ partnerId, pushToken }) {
      const existing = tokens.get(pushToken);
      if (!existing || existing.partnerId !== partnerId) return false;
      tokens.delete(pushToken);
      return true;
    },
    async removeAllTokensForPartner(partnerId) {
      for (const [k, v] of tokens.entries()) {
        if (v.partnerId === partnerId) tokens.delete(k);
      }
    },
    async countActiveTokens(partnerId) {
      return Array.from(tokens.values()).filter((t) => t.partnerId === partnerId && t.isActive).length;
    },
    async getOfferAssignment(id) {
      return assignments.get(id) ?? null;
    },
    async findEligibleTargetsForOffer(assignmentId, targetPartnerId) {
      const targets = [];
      for (const t of tokens.values()) {
        if (!t.isActive) continue;
        const p = partners.get(t.partnerId);
        if (!p || p.accountStatus !== 'APPROVED' || !p.isOnline) continue;
        if (targetPartnerId && p.id !== targetPartnerId) continue;
        if (notified.has(`${assignmentId}:${p.id}`)) continue;
        targets.push({ partnerId: p.id, pushToken: t.pushToken });
      }
      return targets;
    },
    async markOfferNotified(assignmentId, partnerIds) {
      for (const pid of partnerIds) {
        notified.add(`${assignmentId}:${pid}`);
      }
    },
  };

  function seedPartner(id, accountStatus, isOnline) {
    partners.set(id, { id, accountStatus, isOnline });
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

  return { partners, tokens, assignments, authRepo, notifRepo, seedPartner };
}

async function withNotifServer({ pushProvider }) {
  const nowMsRef = { value: Date.parse('2026-12-22T10:00:00Z') };
  const mocks = createMockNotificationRepos();
  const service = new PartnerNotificationService(
    mocks.notifRepo,
    pushProvider,
    () => nowMsRef.value,
  );
  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/partner/notifications',
    createPartnerNotificationRouter({ jwtSecret: TEST_JWT_SECRET }, mocks.authRepo, service),
  );
  app.use(createErrorHandler('test'));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    ...mocks,
    nowMsRef,
    service,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Delivery Partner Push Notifications (Task 06M)', () => {
  it('registers, enforces ownership on removal, and fails safely when push provider is unconfigured', async () => {
    const srv = await withNotifServer({ pushProvider: createPushProvider('') });
    try {
      const p1 = crypto.randomUUID();
      const p2 = crypto.randomUUID();
      const token1 = srv.seedPartner(p1, 'APPROVED', true);
      const token2 = srv.seedPartner(p2, 'APPROVED', true);

      // Register valid Expo token
      const regRes = await fetch(`${srv.baseUrl}/api/v1/partner/notifications/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ pushToken: 'ExponentPushToken[abc123_XYZ]', platform: 'ios' }),
      });
      assert.equal(regRes.status, 200);
      assert.equal((await regRes.json()).registered, true);

      // Another partner cannot remove p1's token
      const otherDel = await fetch(`${srv.baseUrl}/api/v1/partner/notifications/token`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token2}` },
        body: JSON.stringify({ pushToken: 'ExponentPushToken[abc123_XYZ]' }),
      });
      assert.equal((await otherDel.json()).removed, false);

      // Offer notification fails safely when provider is unconfigured
      const offerId = crypto.randomUUID();
      srv.assignments.set(offerId, {
        id: offerId,
        externalOrderId: 'Z800',
        externalRestaurantId: 'R1',
        partnerId: null,
        pickupName: 'Spice Villa',
        pickupAddress: 'HSR',
        dropAddress: 'Secret Customer Home',
        payoutAmount: 65,
        status: 'OFFERED',
        offerExpiresAt: new Date(srv.nowMsRef.value + 60_000),
      });
      const notifyRes = await srv.service.notifyEligiblePartnersForOffer(offerId);
      assert.equal(notifyRes.notifiedCount, 0);
      assert.equal(notifyRes.skippedReason, 'PUSH_PROVIDER_UNCONFIGURED');

      // Owner can remove token
      const ownerDel = await fetch(`${srv.baseUrl}/api/v1/partner/notifications/token`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ pushToken: 'ExponentPushToken[abc123_XYZ]' }),
      });
      assert.equal((await ownerDel.json()).removed, true);
    } finally {
      await srv.close();
    }
  });

  it('notifies only APPROVED+online partners, deduplicates, skips expired offers, and strips customer PII', async () => {
    const sentBatches = [];
    const mockProvider = {
      isConfigured: true,
      async sendPushNotifications(messages) {
        sentBatches.push(messages);
        return { ok: true, ticketIds: messages.map((_, i) => `t-${i}`) };
      },
    };

    const srv = await withNotifServer({ pushProvider: mockProvider });
    try {
      const onlineApproved = crypto.randomUUID();
      const offlineApproved = crypto.randomUUID();
      const unapprovedOnline = crypto.randomUUID();

      srv.seedPartner(onlineApproved, 'APPROVED', true);
      srv.seedPartner(offlineApproved, 'APPROVED', false);
      srv.seedPartner(unapprovedOnline, 'UNDER_REVIEW', true);

      await srv.service.registerToken({
        partnerId: onlineApproved,
        pushToken: 'ExponentPushToken[p_online_1]',
        platform: 'android',
      });
      await srv.service.registerToken({
        partnerId: offlineApproved,
        pushToken: 'ExponentPushToken[p_offline_2]',
        platform: 'android',
      });
      await srv.service.registerToken({
        partnerId: unapprovedOnline,
        pushToken: 'ExponentPushToken[p_unapproved_3]',
        platform: 'ios',
      });

      const offerId = crypto.randomUUID();
      srv.assignments.set(offerId, {
        id: offerId,
        externalOrderId: 'Z801',
        externalRestaurantId: 'R1',
        partnerId: null,
        pickupName: 'Biryani House',
        pickupAddress: 'HSR',
        dropAddress: 'Private Customer Drop Address 42',
        payoutAmount: 75,
        status: 'OFFERED',
        offerExpiresAt: new Date(srv.nowMsRef.value + 60_000),
      });

      // First send notifies only onlineApproved (1 target), no customer address in payload
      const res1 = await srv.service.notifyEligiblePartnersForOffer(offerId);
      assert.equal(res1.notifiedCount, 1);
      assert.equal(sentBatches[0][0].to, 'ExponentPushToken[p_online_1]');
      assert.doesNotMatch(JSON.stringify(sentBatches[0][0]), /Private Customer Drop Address/);

      // Second send deduplicates -> 0 targets
      const res2 = await srv.service.notifyEligiblePartnersForOffer(offerId);
      assert.equal(res2.notifiedCount, 0);

      // Expired offer skipped
      const expiredId = crypto.randomUUID();
      srv.assignments.set(expiredId, {
        id: expiredId,
        externalOrderId: 'Z802',
        externalRestaurantId: 'R1',
        partnerId: null,
        pickupName: 'Biryani House',
        pickupAddress: 'HSR',
        dropAddress: 'X',
        payoutAmount: 50,
        status: 'OFFERED',
        offerExpiresAt: new Date(srv.nowMsRef.value - 1000),
      });
      const expRes = await srv.service.notifyEligiblePartnersForOffer(expiredId);
      assert.equal(expRes.skippedReason, 'OFFER_EXPIRED');
    } finally {
      await srv.close();
    }
  });

  it('validates Expo push payloads and handles 429 throttling and DeviceNotRegistered responses', async () => {
    const sampleMsg = {
      to: 'ExponentPushToken[valid_123]',
      title: 'New Delivery Offer',
      body: 'Pickup at Spice Villa • ₹65',
      data: {
        type: 'DELIVERY_OFFER',
        assignmentId: 'assign-1',
        orderId: 'Z901',
        pickupName: 'Spice Villa',
        payoutAmount: 65,
        expiresAt: null,
      },
    };

    // 1. Invalid token/payload rejected before network call
    const providerNoNet = createPushProvider('expo-test-token', async () => {
      throw new Error('Should not call fetch for invalid payload');
    });
    const invalidRes = await providerNoNet.sendPushNotifications([
      { ...sampleMsg, to: 'not-an-expo-token' },
    ]);
    assert.equal(invalidRes.ok, false);
    assert.equal(invalidRes.code, 'INVALID_PAYLOAD');

    // 2. 429 throttling handled cleanly
    const throttledProvider = createPushProvider(
      'expo-test-token',
      async () => new Response(JSON.stringify({}), { status: 429 }),
    );
    const throttledRes = await throttledProvider.sendPushNotifications([sampleMsg]);
    assert.equal(throttledRes.ok, false);
    assert.equal(throttledRes.code, 'PUSH_THROTTLED');

    // 3. DeviceNotRegistered tracked in invalidTokens alongside ok tickets
    const mixedProvider = createPushProvider(
      'expo-test-token',
      async () =>
        new Response(
          JSON.stringify({
            data: [
              { status: 'ok', id: 'ticket-1' },
              {
                status: 'error',
                message: 'Not registered',
                details: { error: 'DeviceNotRegistered' },
              },
            ],
          }),
          { status: 200 },
        ),
    );
    const mixedRes = await mixedProvider.sendPushNotifications([
      sampleMsg,
      { ...sampleMsg, to: 'ExponentPushToken[stale_456]' },
    ]);
    assert.equal(mixedRes.ok, true);
    assert.deepEqual(mixedRes.ticketIds, ['ticket-1']);
    assert.deepEqual(mixedRes.invalidTokens, ['ExponentPushToken[stale_456]']);
  });
});
