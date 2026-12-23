import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createErrorHandler } = require('../dist/middleware/errorHandler.js');
const { PartnerSupportService } = require('../dist/modules/partnerSupport/partnerSupportService.js');
const {
  createPartnerSupportRouter,
  createAdminSupportRouter,
} = require('../dist/routes/partnerSupportRoutes.js');
const { createSosDispatchProvider } = require('../dist/services/sosDispatchProvider.js');
const { signAccessToken } = require('../dist/utils/partnerCrypto.js');

const TEST_JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';

function createMockSupportRepos() {
  const partners = new Map();
  const admins = new Map();
  const sessions = new Map();
  const tickets = new Map();
  const sosRequests = new Map();
  const audits = [];

  const authRepo = {
    async findPartnerById(id) {
      const p = partners.get(id);
      return p
        ? { id: p.id, fullName: 'Partner', phone: '+91 9876543210', email: null, accountStatus: p.accountStatus }
        : null;
    },
    async findSessionById(id) {
      return sessions.get(id) ?? null;
    },
  };

  const adminRepo = {
    async findAdminById(id) {
      return admins.get(id) ?? null;
    },
    async findAdminSessionById(id) {
      return sessions.get(id) ?? null;
    },
    async recordAuditLog(entry) {
      audits.push(entry);
    },
  };

  const supportRepo = {
    async countRecentTickets(partnerId, since) {
      return Array.from(tickets.values()).filter(
        (t) => t.partnerId === partnerId && t.createdAt.getTime() >= since.getTime(),
      ).length;
    },
    async createTicket({ partnerId, category, subject, description, assignmentId }) {
      const rec = {
        id: crypto.randomUUID(),
        partnerId,
        category,
        subject,
        description,
        assignmentId: assignmentId ?? null,
        status: 'OPEN',
        adminNotes: null,
        reviewedByAdminId: null,
        resolvedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      tickets.set(rec.id, rec);
      return rec;
    },
    async listTicketsForPartner(partnerId) {
      return Array.from(tickets.values()).filter((t) => t.partnerId === partnerId);
    },
    async getTicketById(id) {
      return tickets.get(id) ?? null;
    },
    async listAllTickets(status) {
      const all = Array.from(tickets.values());
      return status ? all.filter((t) => t.status === status) : all;
    },
    async updateTicketStatus({ ticketId, status, adminId, adminNotes, now }) {
      const t = tickets.get(ticketId);
      if (!t) return null;
      t.status = status;
      t.reviewedByAdminId = adminId;
      if (adminNotes) t.adminNotes = adminNotes;
      if (status === 'RESOLVED' || status === 'CLOSED') t.resolvedAt = now;
      t.updatedAt = now;
      return t;
    },
    async getActiveSosForPartner(partnerId) {
      return (
        Array.from(sosRequests.values()).find(
          (s) =>
            s.partnerId === partnerId &&
            ['RECORDED_PENDING_DISPATCH', 'DISPATCHED', 'ACKNOWLEDGED'].includes(s.status),
        ) ?? null
      );
    },
    async createSosRequest({ partnerId, assignmentId, latitude, longitude, note }) {
      const rec = {
        id: crypto.randomUUID(),
        partnerId,
        assignmentId: assignmentId ?? null,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
        note: note ?? null,
        status: 'RECORDED_PENDING_DISPATCH',
        providerDispatched: false,
        providerReference: null,
        resolvedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      sosRequests.set(rec.id, rec);
      return rec;
    },
    async markSosDispatched({ sosId, providerReference, now }) {
      const s = sosRequests.get(sosId);
      if (!s) return null;
      s.status = 'DISPATCHED';
      s.providerDispatched = true;
      s.providerReference = providerReference;
      s.updatedAt = now;
      return s;
    },
    async getSosById(id) {
      return sosRequests.get(id) ?? null;
    },
    async recordSupportAudit(entry) {
      audits.push(entry);
    },
  };

  function seedPartner(id) {
    partners.set(id, { id, accountStatus: 'APPROVED' });
    const sessionId = crypto.randomUUID();
    sessions.set(sessionId, {
      id: sessionId,
      partnerId: id,
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
    });
    return signAccessToken(
      { sub: id, role: 'PARTNER', accountStatus: 'APPROVED', sessionId },
      TEST_JWT_SECRET,
      900,
    );
  }

  function seedAdmin(id) {
    admins.set(id, { id, email: 'admin@zisti.in', fullName: 'Admin', isActive: true });
    const sessionId = crypto.randomUUID();
    sessions.set(sessionId, {
      id: sessionId,
      adminId: id,
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
    });
    return signAccessToken(
      { sub: id, role: 'ADMIN', accountStatus: 'APPROVED', sessionId },
      TEST_JWT_SECRET,
      900,
    );
  }

  return { authRepo, adminRepo, supportRepo, audits, seedPartner, seedAdmin };
}

async function withSupportServer() {
  const mocks = createMockSupportRepos();
  const service = new PartnerSupportService(
    mocks.supportRepo,
    createSosDispatchProvider('', ''),
  );
  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/partner/support',
    createPartnerSupportRouter({ jwtSecret: TEST_JWT_SECRET }, mocks.authRepo, service),
  );
  app.use(
    '/api/v1/admin/support',
    createAdminSupportRouter({ jwtSecret: TEST_JWT_SECRET }, mocks.adminRepo, service),
  );
  app.use(createErrorHandler('test'));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    ...mocks,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Delivery Partner SOS & Support Backend (Task 06N)', () => {
  it('enforces auth, ticket creation/ownership, invalid inputs, and admin status transitions', async () => {
    const srv = await withSupportServer();
    try {
      const p1 = crypto.randomUUID();
      const p2 = crypto.randomUUID();
      const token1 = srv.seedPartner(p1);
      const token2 = srv.seedPartner(p2);
      const adminToken = srv.seedAdmin(crypto.randomUUID());

      // Invalid category rejected
      const badCat = await fetch(`${srv.baseUrl}/api/v1/partner/support/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ category: 'INVALID', subject: 'Help', description: 'Issue details' }),
      });
      assert.equal(badCat.status, 400);

      // Valid ticket created
      const createRes = await fetch(`${srv.baseUrl}/api/v1/partner/support/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
        body: JSON.stringify({
          category: 'PAYMENTS',
          subject: 'Payout pending',
          description: 'Last week payout still shows pending.',
        }),
      });
      assert.equal(createRes.status, 201);
      const { ticket } = await createRes.json();
      assert.equal(ticket.status, 'OPEN');

      // Other partner blocked from reading ticket
      const otherRead = await fetch(
        `${srv.baseUrl}/api/v1/partner/support/tickets/${ticket.id}`,
        { headers: { Authorization: `Bearer ${token2}` } },
      );
      assert.equal(otherRead.status, 403);

      // Admin transitions OPEN -> RESOLVED
      const resolveRes = await fetch(
        `${srv.baseUrl}/api/v1/admin/support/tickets/${ticket.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'RESOLVED', adminNotes: 'Verified with payout batch.' }),
        },
      );
      assert.equal(resolveRes.status, 200);
      assert.equal((await resolveRes.json()).ticket.status, 'RESOLVED');

      // Invalid backward transition RESOLVED -> OPEN rejected
      const backRes = await fetch(
        `${srv.baseUrl}/api/v1/admin/support/tickets/${ticket.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'OPEN' }),
        },
      );
      assert.equal(backRes.status, 409);
    } finally {
      await srv.close();
    }
  });

  it('validates SOS GPS, prevents duplicate active SOS, records audit, and reports providerDispatched=false honestly', async () => {
    const srv = await withSupportServer();
    try {
      const p1 = crypto.randomUUID();
      const token1 = srv.seedPartner(p1);

      // Invalid (0,0) GPS rejected
      const badGps = await fetch(`${srv.baseUrl}/api/v1/partner/support/sos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ latitude: 0, longitude: 0 }),
      });
      assert.equal(badGps.status, 400);

      // Valid SOS recorded with providerDispatched=false
      const sosRes = await fetch(`${srv.baseUrl}/api/v1/partner/support/sos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ latitude: 12.914, longitude: 77.648, note: 'Bike breakdown' }),
      });
      assert.equal(sosRes.status, 201);
      const sosBody = await sosRes.json();
      assert.equal(sosBody.providerDispatched, false);
      assert.equal(sosBody.providerCode, 'SOS_PROVIDER_UNCONFIGURED');
      assert.equal(sosBody.sosRequest.status, 'RECORDED_PENDING_DISPATCH');

      // Duplicate active SOS prevented with 409
      const dupSos = await fetch(`${srv.baseUrl}/api/v1/partner/support/sos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ latitude: 12.914, longitude: 77.648 }),
      });
      assert.equal(dupSos.status, 409);
      assert.equal((await dupSos.json()).error.code, 'ACTIVE_SOS_EXISTS');
      assert.ok(srv.audits.some((a) => a.action === 'PARTNER_SOS_REQUESTED'));
    } finally {
      await srv.close();
    }
  });
});
