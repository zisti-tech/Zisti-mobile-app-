import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { AppError } = require('../dist/types/errors.js');
const { createErrorHandler } = require('../dist/middleware/errorHandler.js');
const { PartnerDispatchService } = require('../dist/modules/partnerDispatch/partnerDispatchService.js');
const { createPartnerAvailabilityRouter } = require('../dist/routes/partnerAvailabilityRoutes.js');
const { createPartnerDispatchRouter } = require('../dist/routes/partnerDispatchRoutes.js');
const { signAccessToken } = require('../dist/utils/partnerCrypto.js');

const TEST_JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';

function createMockDispatchRepos() {
  const partners = new Map();
  const assignments = new Map();
  const events = [];
  const sessions = new Map();

  const authRepo = {
    async findPartnerById(id) {
      const p = partners.get(id);
      if (!p) return null;
      return {
        id: p.id,
        fullName: p.fullName,
        phone: p.phone,
        email: null,
        accountStatus: p.accountStatus,
      };
    },
    async findSessionById(sessionId) {
      return sessions.get(sessionId) ?? null;
    },
  };

  const ACTIVE_STATUSES = new Set([
    'EN_ROUTE_PICKUP',
    'AT_RESTAURANT',
    'PICKED_UP',
    'EN_ROUTE_DROP',
    'ARRIVED',
  ]);

  const dispatchRepo = {
    async getPartnerAvailability(partnerId) {
      const p = partners.get(partnerId);
      if (!p) return null;
      return {
        partnerId: p.id,
        accountStatus: p.accountStatus,
        isOnline: p.isOnline,
        updatedAt: p.updatedAt,
      };
    },
    async setPartnerAvailability(partnerId, isOnline) {
      const p = partners.get(partnerId);
      if (!p) return null;
      p.isOnline = isOnline;
      p.updatedAt = new Date();
      return {
        partnerId: p.id,
        accountStatus: p.accountStatus,
        isOnline: p.isOnline,
        updatedAt: p.updatedAt,
      };
    },
    async createExternalAssignmentIdempotent(input) {
      for (const existing of assignments.values()) {
        if (existing.externalOrderId === input.externalOrderId) {
          return { assignment: existing, created: false };
        }
      }
      const rec = {
        id: crypto.randomUUID(),
        externalOrderId: input.externalOrderId,
        externalRestaurantId: input.externalRestaurantId,
        partnerId: input.targetPartnerId ?? null,
        pickupName: input.pickupName,
        pickupAddress: input.pickupAddress,
        pickupLat: input.pickupLat ?? null,
        pickupLng: input.pickupLng ?? null,
        dropAddress: input.dropAddress,
        dropLat: input.dropLat ?? null,
        dropLng: input.dropLng ?? null,
        payoutAmount: input.payoutAmount,
        status: 'OFFERED',
        offerExpiresAt: input.offerExpiresAt ?? null,
        assignedAt: null,
        acceptedAt: null,
        rejectedAt: null,
        completedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      assignments.set(rec.id, rec);
      events.push({ assignmentId: rec.id, eventType: 'ASSIGNMENT_CREATED' });
      return { assignment: rec, created: true };
    },
    async listAvailableOffers(partnerId, now) {
      return Array.from(assignments.values()).filter(
        (a) =>
          a.status === 'OFFERED' &&
          (!a.offerExpiresAt || a.offerExpiresAt.getTime() > now.getTime()) &&
          (!a.partnerId || a.partnerId === partnerId),
      );
    },
    async getAssignmentById(id) {
      return assignments.get(id) ?? null;
    },
    async getActiveAssignmentForPartner(partnerId) {
      return (
        Array.from(assignments.values()).find(
          (a) => a.partnerId === partnerId && ACTIVE_STATUSES.has(a.status),
        ) ?? null
      );
    },
    async acceptOfferAtomically({ offerId, partnerId, now }) {
      const existingActive = Array.from(assignments.values()).find(
        (a) => a.partnerId === partnerId && ACTIVE_STATUSES.has(a.status),
      );
      if (existingActive) {
        throw new AppError(409, 'ACTIVE_ASSIGNMENT_EXISTS', 'Active delivery exists.');
      }
      const offer = assignments.get(offerId);
      if (!offer) throw new AppError(404, 'OFFER_NOT_FOUND', 'Offer not found.');
      if (offer.status !== 'OFFERED') {
        throw new AppError(409, 'OFFER_ALREADY_CLAIMED', 'Offer already claimed.');
      }
      if (offer.partnerId && offer.partnerId !== partnerId) {
        throw new AppError(403, 'FORBIDDEN', 'Offer belongs to another partner.');
      }
      if (offer.offerExpiresAt && offer.offerExpiresAt.getTime() <= now.getTime()) {
        throw new AppError(410, 'OFFER_EXPIRED', 'Offer expired.');
      }
      offer.partnerId = partnerId;
      offer.status = 'EN_ROUTE_PICKUP';
      offer.acceptedAt = now;
      offer.assignedAt = now;
      offer.updatedAt = now;
      events.push({ assignmentId: offer.id, actorId: partnerId, eventType: 'OFFER_ACCEPTED' });
      return offer;
    },
    async rejectOffer({ offerId, partnerId, reason, now }) {
      const offer = assignments.get(offerId);
      if (!offer) throw new AppError(404, 'OFFER_NOT_FOUND', 'Offer not found.');
      if (offer.status !== 'OFFERED') {
        throw new AppError(409, 'OFFER_ALREADY_CLAIMED', 'Offer already claimed.');
      }
      if (offer.partnerId && offer.partnerId !== partnerId) {
        throw new AppError(403, 'FORBIDDEN', 'Offer belongs to another partner.');
      }
      if (offer.partnerId === partnerId) offer.partnerId = null;
      offer.rejectedAt = now;
      offer.updatedAt = now;
      events.push({
        assignmentId: offer.id,
        actorId: partnerId,
        eventType: 'OFFER_REJECTED',
        reason,
      });
      return offer;
    },
    async listDeliveryHistoryForPartner(query) {
      const targetStatuses = query.status
        ? [query.status]
        : ['DELIVERED', 'CANCELLED'];
      const filtered = [...assignments.values()]
        .filter((a) => {
          if (a.partnerId !== query.partnerId) return false;
          if (!targetStatuses.includes(a.status)) return false;
          const ts = (a.completedAt ?? a.updatedAt).getTime();
          if (query.from && ts < query.from.getTime()) return false;
          if (query.to && ts > query.to.getTime()) return false;
          return true;
        })
        .sort(
          (a, b) =>
            (b.completedAt ?? b.updatedAt).getTime() -
            (a.completedAt ?? a.updatedAt).getTime(),
        );
      const total = filtered.length;
      const items = filtered.slice(query.offset, query.offset + query.limit);
      return { items, total };
    },
  };

  function seedPartner(id, accountStatus, isOnline = false) {
    partners.set(id, {
      id,
      fullName: `Partner ${id.slice(0, 4)}`,
      phone: '+91 9876543210',
      accountStatus,
      isOnline,
      updatedAt: new Date(),
    });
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

  return { partners, assignments, events, authRepo, dispatchRepo, seedPartner };
}

async function withDispatchServer() {
  const nowMsRef = { value: Date.parse('2026-12-22T10:00:00Z') };
  const mocks = createMockDispatchRepos();
  const service = new PartnerDispatchService(mocks.dispatchRepo, () => nowMsRef.value);

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/partner/availability',
    createPartnerAvailabilityRouter({ jwtSecret: TEST_JWT_SECRET }, mocks.authRepo, service),
  );
  app.use(
    '/api/v1/deliveries',
    createPartnerDispatchRouter({ jwtSecret: TEST_JWT_SECRET }, mocks.authRepo, service),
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

describe('Partner Availability & Delivery Dispatch Foundation (Task 06E)', () => {
  it('enforces approval & suspension rules for availability changes', async () => {
    const srv = await withDispatchServer();
    try {
      const pendingToken = srv.seedPartner(crypto.randomUUID(), 'UNDER_REVIEW', false);
      const suspendedToken = srv.seedPartner(crypto.randomUUID(), 'SUSPENDED', false);
      const approvedToken = srv.seedPartner(crypto.randomUUID(), 'APPROVED', false);

      // Unapproved blocked
      const resPending = await fetch(`${srv.baseUrl}/api/v1/partner/availability`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${pendingToken}`,
        },
        body: JSON.stringify({ isOnline: true }),
      });
      assert.equal(resPending.status, 403);
      assert.equal((await resPending.json()).error.code, 'PARTNER_NOT_APPROVED');

      // Suspended blocked
      const resSusp = await fetch(`${srv.baseUrl}/api/v1/partner/availability`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${suspendedToken}`,
        },
        body: JSON.stringify({ isOnline: true }),
      });
      assert.equal(resSusp.status, 403);

      // Approved partner goes online & persists
      const resOk = await fetch(`${srv.baseUrl}/api/v1/partner/availability`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${approvedToken}`,
        },
        body: JSON.stringify({ isOnline: true }),
      });
      assert.equal(resOk.status, 200);
      assert.equal((await resOk.json()).isOnline, true);
    } finally {
      await srv.close();
    }
  });

  it('enforces external integration auth, idempotency, expiry, concurrent acceptance, rejection events, and single-active-assignment', async () => {
    const srv = await withDispatchServer();
    try {
      const partner1 = crypto.randomUUID();
      const partner2 = crypto.randomUUID();
      const token1 = srv.seedPartner(partner1, 'APPROVED', true);
      const token2 = srv.seedPartner(partner2, 'APPROVED', true);

      // 1. Missing integration credentials fails closed
      await assert.rejects(
        () =>
          srv.service.receiveExternalAssignment(
            {
              externalOrderId: 'EXT-100',
              externalRestaurantId: 'REST-1',
              pickupName: 'Spice Villa',
              pickupAddress: 'HSR Layout',
              dropAddress: 'Koramangala',
              payoutAmount: 65,
            },
            { configured: false, authorized: false },
          ),
        (err) => err.code === 'INTEGRATION_UNCONFIGURED',
      );

      // 2. Idempotent assignment creation
      const created1 = await srv.service.receiveExternalAssignment(
        {
          externalOrderId: 'EXT-100',
          externalRestaurantId: 'REST-1',
          pickupName: 'Spice Villa',
          pickupAddress: 'HSR Layout',
          dropAddress: 'Koramangala',
          payoutAmount: 65,
          offerExpiresAt: new Date(srv.nowMsRef.value + 60_000),
        },
        { configured: true, authorized: true },
      );
      const createdDup = await srv.service.receiveExternalAssignment(
        {
          externalOrderId: 'EXT-100',
          externalRestaurantId: 'REST-1',
          pickupName: 'Spice Villa',
          pickupAddress: 'HSR Layout',
          dropAddress: 'Koramangala',
          payoutAmount: 65,
        },
        { configured: true, authorized: true },
      );
      assert.equal(created1.created, true);
      assert.equal(createdDup.created, false);
      assert.equal(created1.assignment.id, createdDup.assignment.id);

      // 3. Partner 2 rejects offer -> records event
      const rejRes = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/offers/${created1.assignment.id}/reject`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token2}`,
          },
          body: JSON.stringify({ reason: 'Too far' }),
        },
      );
      assert.equal(rejRes.status, 200);
      assert.ok(srv.events.some((e) => e.eventType === 'OFFER_REJECTED'));

      // 4. Concurrent acceptance: only one partner wins, second gets 409 OFFER_ALREADY_CLAIMED
      const [acc1, acc2] = await Promise.all([
        fetch(`${srv.baseUrl}/api/v1/deliveries/offers/${created1.assignment.id}/accept`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token1}` },
        }),
        fetch(`${srv.baseUrl}/api/v1/deliveries/offers/${created1.assignment.id}/accept`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token2}` },
        }),
      ]);
      const statuses = [acc1.status, acc2.status].sort();
      assert.deepEqual(statuses, [200, 409]);

      // 5. Partner with active assignment cannot accept a second assignment
      const winnerToken = acc1.status === 200 ? token1 : token2;
      const secondJob = await srv.service.receiveExternalAssignment(
        {
          externalOrderId: 'EXT-101',
          externalRestaurantId: 'REST-2',
          pickupName: 'Biryani House',
          pickupAddress: 'HSR Sector 2',
          dropAddress: 'BTM',
          payoutAmount: 50,
          offerExpiresAt: new Date(srv.nowMsRef.value + 60_000),
        },
        { configured: true, authorized: true },
      );
      const secondAcc = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/offers/${secondJob.assignment.id}/accept`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${winnerToken}` },
        },
      );
      assert.equal(secondAcc.status, 409);
      assert.equal((await secondAcc.json()).error.code, 'ACTIVE_ASSIGNMENT_EXISTS');

      // 6. Expired offer is rejected with 410 OFFER_EXPIRED
      const loserToken = acc1.status === 200 ? token2 : token1;
      srv.nowMsRef.value += 120_000;
      const expRes = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/offers/${secondJob.assignment.id}/accept`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${loserToken}` },
        },
      );
      assert.equal(expRes.status, 410);
      assert.equal((await expRes.json()).error.code, 'OFFER_EXPIRED');
    } finally {
      await srv.close();
    }
  });

  it('serves partner-scoped delivery history with pagination, filters, and empty state (Task 06Q)', async () => {
    const srv = await withDispatchServer();
    try {
      const p1 = crypto.randomUUID();
      const p2 = crypto.randomUUID();
      const token1 = srv.seedPartner(p1, 'APPROVED', true);

      // 1. Unauthenticated rejected
      const unauth = await fetch(`${srv.baseUrl}/api/v1/deliveries/history`);
      assert.equal(unauth.status, 401);

      // 2. Empty history
      const emptyRes = await fetch(`${srv.baseUrl}/api/v1/deliveries/history`, {
        headers: { Authorization: `Bearer ${token1}` },
      });
      assert.equal(emptyRes.status, 200);
      const emptyBody = await emptyRes.json();
      assert.deepEqual(emptyBody.deliveries, []);
      assert.equal(emptyBody.total, 0);

      // 3. Seed DELIVERED, CANCELLED, ACTIVE (p1) + DELIVERED (p2)
      const now = srv.nowMsRef.value;
      srv.assignments.set('a-old', {
        id: 'a-old',
        externalOrderId: 'ORD-101',
        externalRestaurantId: 'R-1',
        partnerId: p1,
        pickupName: 'Spice Villa',
        pickupAddress: 'HSR Sector 1',
        dropAddress: 'Koramangala 4th Block',
        payoutAmount: 45,
        status: 'DELIVERED',
        completedAt: new Date(now - 3600_000),
        createdAt: new Date(now - 4200_000),
        updatedAt: new Date(now - 3600_000),
      });
      srv.assignments.set('a-new', {
        id: 'a-new',
        externalOrderId: 'ORD-102',
        externalRestaurantId: 'R-2',
        partnerId: p1,
        pickupName: 'Biryani House',
        pickupAddress: 'HSR Sector 2',
        dropAddress: 'Indiranagar 100ft Rd',
        payoutAmount: 60,
        status: 'CANCELLED',
        completedAt: new Date(now - 600_000),
        createdAt: new Date(now - 1200_000),
        updatedAt: new Date(now - 600_000),
      });
      srv.assignments.set('a-active', {
        id: 'a-active',
        externalOrderId: 'ORD-103',
        externalRestaurantId: 'R-3',
        partnerId: p1,
        pickupName: 'Active Cafe',
        pickupAddress: 'BTM',
        dropAddress: 'Jayanagar',
        payoutAmount: 55,
        status: 'EN_ROUTE_PICKUP',
        completedAt: null,
        createdAt: new Date(now),
        updatedAt: new Date(now),
      });
      srv.assignments.set('a-other', {
        id: 'a-other',
        externalOrderId: 'ORD-999',
        externalRestaurantId: 'R-4',
        partnerId: p2,
        pickupName: 'Other Partner Grill',
        pickupAddress: 'Whitefield',
        dropAddress: 'Marathahalli',
        payoutAmount: 80,
        status: 'DELIVERED',
        completedAt: new Date(now),
        createdAt: new Date(now),
        updatedAt: new Date(now),
      });

      // 4. Sorted newest first, excludes ACTIVE & other partner
      const listRes = await fetch(`${srv.baseUrl}/api/v1/deliveries/history`, {
        headers: { Authorization: `Bearer ${token1}` },
      });
      assert.equal(listRes.status, 200);
      const listBody = await listRes.json();
      assert.equal(listBody.total, 2);
      assert.equal(listBody.deliveries[0].orderId, '#ORD-102');
      assert.equal(listBody.deliveries[0].drop, 'Indiranagar 100ft Rd');
      assert.equal(listBody.deliveries[0].status, 'CANCELLED');
      assert.equal(listBody.deliveries[1].orderId, '#ORD-101');
      assert.equal(listBody.deliveries[1].pickup, 'Spice Villa');
      assert.equal(listBody.deliveries[1].drop, 'Koramangala 4th Block');
      assert.equal(listBody.deliveries[1].amount, 45);

      // 5. Pagination & status filter
      const pageRes = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/history?page=1&limit=1`,
        { headers: { Authorization: `Bearer ${token1}` } },
      );
      const pageBody = await pageRes.json();
      assert.equal(pageBody.deliveries.length, 1);
      assert.equal(pageBody.total, 2);

      const deliveredRes = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/history?status=DELIVERED`,
        { headers: { Authorization: `Bearer ${token1}` } },
      );
      const deliveredBody = await deliveredRes.json();
      assert.equal(deliveredBody.total, 1);
      assert.equal(deliveredBody.deliveries[0].orderId, '#ORD-101');

      // 6. Invalid date filter returns 400
      const badDate = await fetch(
        `${srv.baseUrl}/api/v1/deliveries/history?from=not-a-date`,
        { headers: { Authorization: `Bearer ${token1}` } },
      );
      assert.equal(badDate.status, 400);
    } finally {
      await srv.close();
    }
  });
});
