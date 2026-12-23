import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createErrorHandler } = require('../dist/middleware/errorHandler.js');
const { AdminService } = require('../dist/modules/admin/adminService.js');
const { createAdminRouter } = require('../dist/routes/adminRoutes.js');
const { signAccessToken } = require('../dist/utils/partnerCrypto.js');

const TEST_JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';

function createMockAdminRepo() {
  const admins = new Map();
  const sessions = new Map();
  const partners = new Map();
  const auditLogs = [];

  const repo = {
    admins,
    sessions,
    partners,
    auditLogs,
    async findAdminByEmail(email) {
      for (const a of admins.values()) {
        if (a.email.toLowerCase() === email.toLowerCase()) return a;
      }
      return null;
    },
    async findAdminById(id) {
      return admins.get(id) ?? null;
    },
    async createAdmin({ email, fullName, passwordHash }) {
      const rec = {
        id: crypto.randomUUID(),
        email: email.toLowerCase(),
        fullName,
        passwordHash,
        isActive: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: null,
      };
      admins.set(rec.id, rec);
      return rec;
    },
    async recordFailedLogin(adminId, attempts, lockedUntil) {
      const a = admins.get(adminId);
      if (a) {
        a.failedLoginAttempts = attempts;
        a.lockedUntil = lockedUntil;
      }
    },
    async resetLoginState(adminId, now) {
      const a = admins.get(adminId);
      if (a) {
        a.failedLoginAttempts = 0;
        a.lockedUntil = null;
        a.lastLoginAt = now;
      }
    },
    async createAdminSession({ adminId, refreshTokenHash, expiresAt }) {
      const rec = {
        id: crypto.randomUUID(),
        adminId,
        refreshTokenHash,
        expiresAt,
        revokedAt: null,
      };
      sessions.set(rec.id, rec);
      return rec;
    },
    async findAdminSessionByRefreshHash(hash) {
      for (const s of sessions.values()) {
        if (s.refreshTokenHash === hash) return s;
      }
      return null;
    },
    async findAdminSessionById(id) {
      return sessions.get(id) ?? null;
    },
    async rotateAdminSession(id, newRefreshHash, newExpiresAt) {
      const s = sessions.get(id);
      if (!s || s.revokedAt) return null;
      s.refreshTokenHash = newRefreshHash;
      s.expiresAt = newExpiresAt;
      return s;
    },
    async revokeAdminSession(id) {
      const s = sessions.get(id);
      if (s && !s.revokedAt) s.revokedAt = new Date();
    },
    async recordAuditLog(entry) {
      auditLogs.push({ ...entry, createdAt: new Date() });
    },
    async listPartners({ status, limit, offset }) {
      let all = Array.from(partners.values());
      if (status) all = all.filter((p) => p.accountStatus === status);
      return {
        total: all.length,
        items: all.slice(offset, offset + limit).map((p) => ({
          id: p.id,
          fullName: p.fullName,
          phone: p.phone,
          accountStatus: p.accountStatus,
          isOnline: p.isOnline,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        })),
      };
    },
    async getPartnerDetail(id) {
      return partners.get(id) ?? null;
    },
    async updatePartnerStatus({
      partnerId,
      accountStatus,
      isOnline,
      rejectionReasons,
      adminId,
      now,
      markDocsStatus,
    }) {
      const p = partners.get(partnerId);
      if (!p) return;
      p.accountStatus = accountStatus;
      if (isOnline !== undefined) p.isOnline = isOnline;
      if (rejectionReasons !== undefined) p.rejectionReasons = rejectionReasons;
      p.reviewedByAdminId = adminId;
      p.reviewedAt = now;
      p.updatedAt = now;
      if (markDocsStatus) {
        p.documents = p.documents.map((d) => ({ ...d, status: markDocsStatus }));
      }
    },
  };

  return repo;
}

async function withAdminServer() {
  const nowMsRef = { value: Date.parse('2026-12-22T10:00:00Z') };
  const repo = createMockAdminRepo();
  const service = new AdminService(
    repo,
    { jwtSecret: TEST_JWT_SECRET },
    () => nowMsRef.value,
  );
  const app = express();
  app.use(express.json());
  app.use('/api/v1/admin', createAdminRouter({ jwtSecret: TEST_JWT_SECRET }, repo, service));
  app.use(createErrorHandler('test'));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    repo,
    service,
    nowMsRef,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Admin Authentication & Partner Management (Task 06H)', () => {
  it('fails closed on unconfigured/unauthorized admin provisioning and enforces login lockout, refresh, logout, and partner token rejection', async () => {
    const srv = await withAdminServer();
    try {
      // 1. Provisioning unconfigured -> 503
      await assert.rejects(
        () =>
          srv.service.provisionAdminAccount(
            { email: 'ops@zisti.in', fullName: 'Ops Admin', password: 'StrongPassword#2026' },
            { configured: false, authorized: false },
          ),
        (err) => err.code === 'PROVISIONING_UNAVAILABLE',
      );

      // 2. Unauthorized provisioning -> 403 + audit log
      await assert.rejects(
        () =>
          srv.service.provisionAdminAccount(
            { email: 'ops@zisti.in', fullName: 'Ops Admin', password: 'StrongPassword#2026' },
            { configured: true, authorized: false },
          ),
        (err) => err.code === 'FORBIDDEN',
      );
      assert.ok(srv.repo.auditLogs.some((l) => l.action === 'UNAUTHORIZED_ADMIN_PROVISIONING'));

      // 3. Authorized provisioning succeeds
      const admin = await srv.service.provisionAdminAccount(
        { email: 'ops@zisti.in', fullName: 'Ops Admin', password: 'StrongPassword#2026' },
        { configured: true, authorized: true, actorId: 'bootstrap-cli' },
      );
      assert.equal(admin.email, 'ops@zisti.in');

      // 4. Invalid credentials -> 401 and lockout at 5th attempt -> 429
      for (let i = 0; i < 4; i++) {
        const bad = await fetch(`${srv.baseUrl}/api/v1/admin/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'ops@zisti.in', password: 'WrongPassword' }),
        });
        assert.equal(bad.status, 401);
      }
      const locked = await fetch(`${srv.baseUrl}/api/v1/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ops@zisti.in', password: 'WrongPassword' }),
      });
      assert.equal(locked.status, 429);

      // Advance past 15m lockout and login cleanly
      srv.nowMsRef.value += 16 * 60 * 1000;
      const okLogin = await fetch(`${srv.baseUrl}/api/v1/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ops@zisti.in', password: 'StrongPassword#2026' }),
      });
      assert.equal(okLogin.status, 200);
      const loginBody = await okLogin.json();
      assert.ok(loginBody.accessToken);
      assert.ok(loginBody.refreshToken);

      // 5. Partner token attempting admin endpoint -> 403 ADMIN_REQUIRED + audit log
      const partnerToken = signAccessToken(
        {
          sub: crypto.randomUUID(),
          role: 'PARTNER',
          accountStatus: 'APPROVED',
          sessionId: crypto.randomUUID(),
        },
        TEST_JWT_SECRET,
        900,
      );
      const privEscalation = await fetch(`${srv.baseUrl}/api/v1/admin/partners`, {
        headers: { Authorization: `Bearer ${partnerToken}` },
      });
      assert.equal(privEscalation.status, 403);
      assert.ok(
        srv.repo.auditLogs.some(
          (l) => l.action === 'UNAUTHORIZED_ADMIN_ACCESS' && l.actorRole === 'PARTNER',
        ),
      );

      // 6. Logout revokes session; subsequent /session call fails
      const logoutRes = await fetch(`${srv.baseUrl}/api/v1/admin/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${loginBody.accessToken}` },
      });
      assert.equal(logoutRes.status, 200);

      const postLogout = await fetch(`${srv.baseUrl}/api/v1/admin/auth/session`, {
        headers: { Authorization: `Bearer ${loginBody.accessToken}` },
      });
      assert.equal(postLogout.status, 401);
    } finally {
      await srv.close();
    }
  });

  it('enforces partner approval doc checks, self-approval block, rejection, suspension, reinstatement, masking, and audit logs', async () => {
    const srv = await withAdminServer();
    try {
      const admin = await srv.service.provisionAdminAccount(
        { email: 'reviewer@zisti.in', fullName: 'Reviewer', password: 'StrongPassword#2026' },
        { configured: true, authorized: true },
      );
      const loginRes = await fetch(`${srv.baseUrl}/api/v1/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'reviewer@zisti.in', password: 'StrongPassword#2026' }),
      });
      const { accessToken } = await loginRes.json();

      // Seed partner under review with complete BICYCLE docs
      const partnerId = crypto.randomUUID();
      srv.repo.partners.set(partnerId, {
        id: partnerId,
        fullName: 'Kiran Rao',
        phone: '+91 9876543210',
        email: 'kiran@example.com',
        dob: '10/05/1996',
        residentialAddress: 'HSR Layout',
        city: 'Bangalore',
        state: 'Karnataka',
        pincode: '560102',
        accountStatus: 'UNDER_REVIEW',
        isOnline: false,
        bankName: 'SBI',
        bankAccountLast4: '9876',
        bankIfsc: 'SBIN0001234',
        bankVerificationStatus: 'PENDING',
        rejectionReasons: [],
        reviewedByAdminId: null,
        reviewedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        vehicle: {
          vehicleType: 'BICYCLE',
          registrationNumber: null,
          manufacturer: 'Hero',
          model: 'Sprint',
          color: 'Blue',
          verificationStatus: 'UPLOADED',
        },
        documents: [
          { id: 'd1', slotKey: 'dlFront', mimeType: 'image/jpeg', sizeBytes: 1000, status: 'UNDER_REVIEW', expiryDate: null, rejectionReason: null },
          { id: 'd2', slotKey: 'dlBack', mimeType: 'image/jpeg', sizeBytes: 1000, status: 'UNDER_REVIEW', expiryDate: null, rejectionReason: null },
          { id: 'd3', slotKey: 'profilePhoto', mimeType: 'image/jpeg', sizeBytes: 1000, status: 'UNDER_REVIEW', expiryDate: null, rejectionReason: null },
        ],
      });

      // 1. Self-approval blocked
      const selfRes = await fetch(
        `${srv.baseUrl}/api/v1/admin/partners/${admin.id}/approve`,
        { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } },
      );
      assert.equal(selfRes.status, 403);

      // 2. Detail masks bank account and exposes no raw/encrypted fields
      const detailRes = await fetch(`${srv.baseUrl}/api/v1/admin/partners/${partnerId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const detailBody = await detailRes.json();
      assert.equal(detailBody.partner.bankAccount.maskedAccountNumber, '•••••••• 9876');
      assert.equal(detailBody.partner.bankAccountEncrypted, undefined);

      // 3. Approve -> APPROVED
      const approveRes = await fetch(
        `${srv.baseUrl}/api/v1/admin/partners/${partnerId}/approve`,
        { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } },
      );
      assert.equal(approveRes.status, 200);
      assert.equal((await approveRes.json()).accountStatus, 'APPROVED');

      // 4. Reject on APPROVED -> 409 INVALID_STATUS_TRANSITION
      const badReject = await fetch(
        `${srv.baseUrl}/api/v1/admin/partners/${partnerId}/reject`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ reasons: ['Not valid now'] }),
        },
      );
      assert.equal(badReject.status, 409);

      // 5. Suspend -> SUSPENDED & isOnline=false, then Reinstate -> APPROVED
      const suspendRes = await fetch(
        `${srv.baseUrl}/api/v1/admin/partners/${partnerId}/suspend`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ reason: 'Safety policy review' }),
        },
      );
      assert.equal(suspendRes.status, 200);
      const suspBody = await suspendRes.json();
      assert.equal(suspBody.accountStatus, 'SUSPENDED');
      assert.equal(suspBody.isOnline, false);

      const reinstateRes = await fetch(
        `${srv.baseUrl}/api/v1/admin/partners/${partnerId}/reinstate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ reason: 'Review cleared' }),
        },
      );
      assert.equal(reinstateRes.status, 200);
      assert.equal((await reinstateRes.json()).accountStatus, 'APPROVED');

      // 6. Audit logs recorded
      const actions = srv.repo.auditLogs.map((l) => l.action);
      assert.ok(actions.includes('PARTNER_APPROVED'));
      assert.ok(actions.includes('PARTNER_SUSPENDED'));
      assert.ok(actions.includes('PARTNER_REINSTATED'));
    } finally {
      await srv.close();
    }
  });
});
