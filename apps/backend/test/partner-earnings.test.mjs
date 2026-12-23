import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createErrorHandler } = require('../dist/middleware/errorHandler.js');
const { calculateEarningForAssignment, sumPaiseAmounts } = require('../dist/modules/partnerEarnings/earningCalculator.js');
const { PartnerEarningsService } = require('../dist/modules/partnerEarnings/partnerEarningsService.js');
const { createPartnerEarningsRouter } = require('../dist/routes/partnerEarningsRoutes.js');
const { createPartnerPayoutRouter } = require('../dist/routes/partnerPayoutRoutes.js');
const { signAccessToken } = require('../dist/utils/partnerCrypto.js');

const TEST_JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';

function createMockEarningsRepos() {
  const partners = new Map();
  const earnings = new Map();
  const payouts = new Map();
  const sessions = new Map();

  const authRepo = {
    async findPartnerById(id) {
      const p = partners.get(id);
      return p
        ? { id: p.id, fullName: p.name, phone: '+91 9876543210', email: null, accountStatus: 'APPROVED' }
        : null;
    },
    async findSessionById(sessionId) {
      return sessions.get(sessionId) ?? null;
    },
  };

  const earningsRepo = {
    async createEarningIdempotent({ partnerId, assignmentId, components, earnedAt }) {
      for (const e of earnings.values()) {
        if (e.assignmentId === assignmentId) return { created: false, earningId: null };
      }
      const id = crypto.randomUUID();
      earnings.set(id, {
        id,
        partnerId,
        assignmentId,
        externalOrderId: `EXT-${assignmentId.slice(0, 4)}`,
        pickupName: 'Spice Villa',
        ...components,
        payoutId: null,
        payoutStatus: 'PENDING',
        earnedAt,
      });
      return { created: true, earningId: id };
    },
    async listEarningsByRange(partnerId, from, to) {
      return Array.from(earnings.values()).filter(
        (e) =>
          e.partnerId === partnerId &&
          e.earnedAt.getTime() >= from.getTime() &&
          e.earnedAt.getTime() <= to.getTime(),
      );
    },
    async getEarningById(id) {
      return earnings.get(id) ?? null;
    },
    async listPayouts(partnerId) {
      return Array.from(payouts.values()).filter((p) => p.partnerId === partnerId);
    },
    async getPayoutById(id) {
      return payouts.get(id) ?? null;
    },
    async getAvailableBalanceAmount(partnerId) {
      return sumPaiseAmounts(
        Array.from(earnings.values())
          .filter((e) => e.partnerId === partnerId && !e.payoutId)
          .map((e) => e.totalPayable),
      );
    },
    async getBankSummary(partnerId) {
      const p = partners.get(partnerId);
      return p?.bank ?? null;
    },
  };

  function seedPartner(id, bank = null) {
    partners.set(id, { id, name: 'Partner', bank });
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
      { sub: id, role: 'PARTNER', accountStatus: 'APPROVED', sessionId },
      TEST_JWT_SECRET,
      900,
    );
  }

  return { earnings, payouts, authRepo, earningsRepo, seedPartner };
}

async function withEarningsServer(nowIso = '2026-12-22T10:00:00Z') {
  const nowMsRef = { value: Date.parse(nowIso) };
  const mocks = createMockEarningsRepos();
  const service = new PartnerEarningsService(mocks.earningsRepo, () => nowMsRef.value);

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/earnings',
    createPartnerEarningsRouter({ jwtSecret: TEST_JWT_SECRET }, mocks.authRepo, service),
  );
  app.use(
    '/api/v1/payouts',
    createPartnerPayoutRouter({ jwtSecret: TEST_JWT_SECRET }, mocks.authRepo, service),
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

describe('Delivery Partner Earnings & Payout Backend (Task 06G)', () => {
  it('enforces DELIVERED eligibility and integer-paise monetary precision', () => {
    assert.throws(
      () => calculateEarningForAssignment({ status: 'CANCELLED', payoutAmount: 60 }),
      (err) => err.code === 'EARNING_INELIGIBLE',
    );
    assert.throws(
      () => calculateEarningForAssignment({ status: 'ARRIVED', payoutAmount: 60 }),
      (err) => err.code === 'EARNING_INELIGIBLE',
    );

    const calc = calculateEarningForAssignment({
      status: 'DELIVERED',
      payoutAmount: 40,
      components: {
        basePay: 40.1,
        distancePay: 12.2,
        incentives: 15.05,
        bonuses: 0,
        adjustments: 0,
        deductions: 2.05,
      },
    });
    assert.equal(calc.totalPayable, 65.3);
  });

  it('enforces duplicate earning prevention, period filtering, ownership, payout statuses, and bank masking', async () => {
    const srv = await withEarningsServer('2026-12-22T10:00:00Z');
    try {
      const p1 = crypto.randomUUID();
      const p2 = crypto.randomUUID();
      const token1 = srv.seedPartner(p1, {
        bankName: 'Federal Bank',
        bankAccountLast4: '1234',
        bankIfsc: 'FDRL0001234',
        bankVerificationStatus: 'PENDING',
      });
      const token2 = srv.seedPartner(p2);

      // 1. Empty state returns 0 cleanly
      const emptyRes = await fetch(`${srv.baseUrl}/api/v1/earnings?period=TODAY`, {
        headers: { Authorization: `Bearer ${token1}` },
      });
      assert.equal(emptyRes.status, 200);
      const emptyBody = await emptyRes.json();
      assert.equal(emptyBody.totalEarnings, 0);
      assert.equal(emptyBody.completedDeliveries, 0);
      assert.equal(emptyBody.bankAccount.maskedAccountNumber, '•••••••• 1234');

      // 2. Duplicate earning prevention for same assignmentId
      const assign1 = crypto.randomUUID();
      const comps = calculateEarningForAssignment({ status: 'DELIVERED', payoutAmount: 55 });
      const ins1 = await srv.earningsRepo.createEarningIdempotent({
        partnerId: p1,
        assignmentId: assign1,
        components: comps,
        earnedAt: new Date(Date.parse('2026-12-22T08:00:00Z')),
      });
      const insDup = await srv.earningsRepo.createEarningIdempotent({
        partnerId: p1,
        assignmentId: assign1,
        components: comps,
        earnedAt: new Date(Date.parse('2026-12-22T08:00:00Z')),
      });
      assert.equal(ins1.created, true);
      assert.equal(insDup.created, false);

      // Earlier-in-month earning (2026-12-10)
      const assign2 = crypto.randomUUID();
      await srv.earningsRepo.createEarningIdempotent({
        partnerId: p1,
        assignmentId: assign2,
        components: calculateEarningForAssignment({ status: 'DELIVERED', payoutAmount: 80 }),
        earnedAt: new Date(Date.parse('2026-12-10T10:00:00Z')),
      });

      // 3. TODAY returns 55, MONTH returns 135 (no multipliers!)
      const todayRes = await fetch(`${srv.baseUrl}/api/v1/earnings/summary?period=TODAY`, {
        headers: { Authorization: `Bearer ${token1}` },
      });
      assert.equal((await todayRes.json()).totalEarnings, 55);

      const monthRes = await fetch(`${srv.baseUrl}/api/v1/earnings/summary?period=MONTH`, {
        headers: { Authorization: `Bearer ${token1}` },
      });
      assert.equal((await monthRes.json()).totalEarnings, 135);

      // 4. Ownership check on /:earningId and /:payoutId
      const otherEarning = await fetch(
        `${srv.baseUrl}/api/v1/earnings/${ins1.earningId}`,
        { headers: { Authorization: `Bearer ${token2}` } },
      );
      assert.equal(otherEarning.status, 403);

      const payoutId = crypto.randomUUID();
      srv.payouts.set(payoutId, {
        id: payoutId,
        partnerId: p1,
        amount: 80,
        status: 'FAILED',
        utrReference: null,
        initiatedAt: new Date(Date.parse('2026-12-11T10:00:00Z')),
        settledAt: null,
      });

      const otherPayout = await fetch(`${srv.baseUrl}/api/v1/payouts/${payoutId}`, {
        headers: { Authorization: `Bearer ${token2}` },
      });
      assert.equal(otherPayout.status, 403);

      const payoutList = await fetch(`${srv.baseUrl}/api/v1/payouts`, {
        headers: { Authorization: `Bearer ${token1}` },
      });
      const payoutData = await payoutList.json();
      assert.equal(payoutData.payouts[0].status, 'FAILED');
    } finally {
      await srv.close();
    }
  });
});
