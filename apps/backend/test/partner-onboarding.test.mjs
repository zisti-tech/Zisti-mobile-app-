import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createErrorHandler } = require('../dist/middleware/errorHandler.js');
const { PartnerOnboardingService } = require('../dist/modules/partnerOnboarding/partnerOnboardingService.js');
const { createPartnerOnboardingRouter } = require('../dist/routes/partnerOnboardingRoutes.js');
const { createPrivateStorageService } = require('../dist/services/privateStorage.js');
const { encryptSensitiveText, decryptSensitiveText, resolveAes256Key } = require('../dist/utils/bankCrypto.js');
const { signAccessToken } = require('../dist/utils/partnerCrypto.js');

const TEST_JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long!!';
const TEST_BANK_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function createMockRepos() {
  const partners = new Map();
  const vehicles = new Map();
  const docs = new Map();
  const sessions = new Map();

  const authRepo = {
    async findPartnerById(id) {
      const p = partners.get(id);
      if (!p) return null;
      return {
        id: p.id,
        fullName: p.fullName,
        phone: p.phone,
        email: p.email,
        accountStatus: p.accountStatus,
      };
    },
    async findSessionById(sessionId) {
      return sessions.get(sessionId) ?? null;
    },
  };

  const onboardingRepo = {
    async getPartnerProfile(partnerId) {
      return partners.get(partnerId) ?? null;
    },
    async savePersonalInfo(partnerId, data) {
      const p = partners.get(partnerId);
      if (!p) return;
      p.fullName = data.fullName;
      p.email = data.email ?? p.email;
      p.dob = data.dob;
      p.residentialAddress = data.address;
      p.city = data.city;
      p.state = data.state;
      p.pincode = data.pincode;
      if (p.accountStatus === 'REGISTERED') p.accountStatus = 'DOCUMENTS_PENDING';
      p.updatedAt = new Date();
    },
    async saveVehicleDetails(partnerId, data) {
      const rec = {
        id: crypto.randomUUID(),
        partnerId,
        vehicleType: data.vehicleType,
        registrationNumber: data.registrationNumber ?? null,
        manufacturer: data.manufacturer,
        model: data.model,
        color: data.color,
        verificationStatus: 'UPLOADED',
      };
      vehicles.set(partnerId, rec);
      return rec;
    },
    async getVehicleDetails(partnerId) {
      return vehicles.get(partnerId) ?? null;
    },
    async saveDrivingLicence(partnerId, data) {
      const p = partners.get(partnerId);
      if (!p) return;
      p.dlNumberEncrypted = data.dlNumberEncrypted;
      p.dlNumberMasked = data.dlNumberMasked;
      p.dlIssuingState = data.issuingState;
      p.dlExpiryDate = data.expiryDate;
    },
    async saveBankDetails(partnerId, data) {
      const p = partners.get(partnerId);
      if (!p) return;
      p.bankAccountHolderName = data.accountHolderName;
      p.bankName = data.bankName;
      p.bankAccountEncrypted = data.bankAccountEncrypted;
      p.bankAccountLast4 = data.bankAccountLast4;
      p.bankIfsc = data.ifscCode;
      p.bankVerificationStatus = 'PENDING';
    },
    async upsertDocument({ partnerId, slotKey, storageObjectKey, mimeType, sizeBytes, status }) {
      const key = `${partnerId}:${slotKey}`;
      const rec = {
        id: crypto.randomUUID(),
        partnerId,
        slotKey,
        storageObjectKey,
        mimeType,
        sizeBytes,
        status,
        expiryDate: null,
        rejectionReason: null,
        reviewedByAdminId: null,
        reviewedAt: null,
        updatedAt: new Date(),
      };
      docs.set(key, rec);
      return rec;
    },
    async listDocuments(partnerId) {
      return Array.from(docs.values()).filter((d) => d.partnerId === partnerId);
    },
    async getDocumentBySlot(partnerId, slotKey) {
      return docs.get(`${partnerId}:${slotKey}`) ?? null;
    },
    async updateApplicationStatus({ partnerId, accountStatus, rejectionReasons, reviewedByAdminId, reviewedAt }) {
      const p = partners.get(partnerId);
      if (!p) return null;
      p.accountStatus = accountStatus;
      p.rejectionReasons = rejectionReasons ?? [];
      if (reviewedByAdminId !== undefined) p.reviewedByAdminId = reviewedByAdminId;
      if (reviewedAt !== undefined) p.reviewedAt = reviewedAt;
      p.updatedAt = new Date();
      return p;
    },
    async markDocumentsStatus(partnerId, slots, status, adminId, rejectionReason) {
      for (const slot of slots) {
        const d = docs.get(`${partnerId}:${slot}`);
        if (d) {
          d.status = status;
          if (adminId) d.reviewedByAdminId = adminId;
          if (rejectionReason !== undefined) d.rejectionReason = rejectionReason;
        }
      }
    },
    async listPendingApplications() {
      return Array.from(partners.values()).filter((p) => p.accountStatus === 'UNDER_REVIEW');
    },
  };

  function seedUser(id, role, status = 'REGISTERED') {
    partners.set(id, {
      id,
      fullName: role === 'ADMIN' ? 'Admin Reviewer' : 'Arjun Nair',
      phone: role === 'ADMIN' ? '+91 9000000001' : '+91 9876543210',
      email: null,
      dob: null,
      residentialAddress: null,
      city: null,
      state: null,
      pincode: null,
      accountStatus: status,
      bankName: null,
      bankAccountHolderName: null,
      bankAccountEncrypted: null,
      bankAccountLast4: null,
      bankIfsc: null,
      bankVerificationStatus: 'UNCONFIGURED',
      dlNumberEncrypted: null,
      dlNumberMasked: null,
      dlIssuingState: null,
      dlExpiryDate: null,
      rejectionReasons: [],
      reviewedByAdminId: null,
      reviewedAt: null,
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
      { sub: id, role, accountStatus: status, sessionId },
      TEST_JWT_SECRET,
      900,
    );
  }

  return { partners, authRepo, onboardingRepo, seedUser };
}

async function withOnboardingServer({ storage }) {
  const { partners, authRepo, onboardingRepo, seedUser } = createMockRepos();
  const service = new PartnerOnboardingService(
    onboardingRepo,
    storage,
    { partnerBankEncryptionKey: TEST_BANK_KEY },
  );
  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/partner/onboarding',
    createPartnerOnboardingRouter({ jwtSecret: TEST_JWT_SECRET }, authRepo, service),
  );
  app.use(createErrorHandler('test'));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    partners,
    onboardingRepo,
    seedUser,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Delivery Partner Onboarding & KYC Backend (Task 06D)', () => {
  it('fails closed on document upload when PRIVATE_STORAGE_* is unconfigured', async () => {
    const unconfiguredStorage = createPrivateStorageService({
      privateStorage: { endpoint: '', bucket: '', accessKey: '', secretKey: '' },
    });
    const srv = await withOnboardingServer({ storage: unconfiguredStorage });
    try {
      const partnerToken = srv.seedUser(crypto.randomUUID(), 'PARTNER');
      const form = new FormData();
      form.append('slot', 'profilePhoto');
      form.append('file', new Blob(['fake-img'], { type: 'image/jpeg' }), 'photo.jpg');

      const res = await fetch(`${srv.baseUrl}/api/v1/partner/onboarding/documents`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${partnerToken}` },
        body: form,
      });
      const body = await res.json();
      assert.equal(res.status, 503);
      assert.equal(body.error.code, 'STORAGE_UNAVAILABLE');
    } finally {
      await srv.close();
    }
  });

  it('enforces validation, bank encryption/masking, private doc access, duplicate prevention, admin RBAC, and resubmission', async () => {
    const mockStorage = {
      isConfigured: true,
      async putPrivateDocument({ partnerId, slotKey, mimeType, buffer }) {
        if (!['image/jpeg', 'image/png', 'application/pdf'].includes(mimeType)) {
          const { AppError } = require('../dist/types/errors.js');
          throw new AppError(400, 'INVALID_FILE_TYPE', 'Unsupported MIME type.');
        }
        if (buffer.length > 5 * 1024 * 1024) {
          const { AppError } = require('../dist/types/errors.js');
          throw new AppError(413, 'FILE_TOO_LARGE', 'File exceeds 5MB.');
        }
        return {
          objectKey: `partners/${partnerId}/kyc/${slotKey}/mock.jpg`,
          sizeBytes: buffer.length,
          mimeType,
        };
      },
      async createPrivateAccessReference({ objectKey }) {
        return { objectKey, accessMode: 'PRIVATE_SIGNED_PENDING' };
      },
    };

    const srv = await withOnboardingServer({ storage: mockStorage });
    try {
      const partnerId = crypto.randomUUID();
      const otherPartnerId = crypto.randomUUID();
      const adminId = crypto.randomUUID();

      const partnerToken = srv.seedUser(partnerId, 'PARTNER');
      const otherToken = srv.seedUser(otherPartnerId, 'PARTNER');
      const adminToken = srv.seedUser(adminId, 'ADMIN', 'APPROVED');

      // 1. Unauthenticated rejected
      const unauth = await fetch(`${srv.baseUrl}/api/v1/partner/onboarding`);
      assert.equal(unauth.status, 401);

      // 2. Save bank details -> encrypted at rest, masked in response
      const bankRes = await fetch(`${srv.baseUrl}/api/v1/partner/onboarding/bank`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${partnerToken}`,
        },
        body: JSON.stringify({
          accountHolderName: 'Arjun Nair',
          accountNumber: '12345678901234',
          ifscCode: 'sbin0001234',
          bankName: 'State Bank of India',
        }),
      });
      assert.equal(bankRes.status, 200);
      const bankBody = await bankRes.json();
      assert.equal(bankBody.maskedAccountNumber, '•••••••• 1234');
      assert.equal(bankBody.verificationStatus, 'PENDING');

      const storedPartner = srv.partners.get(partnerId);
      assert.ok(!storedPartner.bankAccountEncrypted.includes('12345678901234'));
      assert.equal(
        decryptSensitiveText(storedPartner.bankAccountEncrypted, TEST_BANK_KEY),
        '12345678901234',
      );
      assert.throws(() =>
        decryptSensitiveText(storedPartner.bankAccountEncrypted, TEST_JWT_SECRET),
      );

      // 3. Invalid MIME rejected
      const badForm = new FormData();
      badForm.append('slot', 'dlFront');
      badForm.append('file', new Blob(['bad'], { type: 'application/x-msdownload' }), 'bad.exe');
      const badDocRes = await fetch(`${srv.baseUrl}/api/v1/partner/onboarding/documents`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${partnerToken}` },
        body: badForm,
      });
      assert.equal(badDocRes.status, 400);

      // 4. Upload required documents for BICYCLE (dlFront, dlBack, profilePhoto)
      for (const slot of ['dlFront', 'dlBack', 'profilePhoto']) {
        const form = new FormData();
        form.append('slot', slot);
        form.append('file', new Blob(['img-bytes'], { type: 'image/jpeg' }), `${slot}.jpg`);
        const upRes = await fetch(`${srv.baseUrl}/api/v1/partner/onboarding/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${partnerToken}` },
          body: form,
        });
        assert.equal(upRes.status, 200);
      }

      // 5. Private document access: owner allowed, other partner forbidden
      const ownerDocRes = await fetch(
        `${srv.baseUrl}/api/v1/partner/onboarding/documents/dlFront`,
        { headers: { Authorization: `Bearer ${partnerToken}` } },
      );
      assert.equal(ownerDocRes.status, 200);
      assert.equal((await ownerDocRes.json()).accessMode, 'PRIVATE_SIGNED_PENDING');

      const crossDocRes = await fetch(
        `${srv.baseUrl}/api/v1/partner/onboarding/documents/dlFront?partnerId=${partnerId}`,
        { headers: { Authorization: `Bearer ${otherToken}` } },
      );
      assert.equal(crossDocRes.status, 403);

      // 6. Submit onboarding -> UNDER_REVIEW, duplicate submit -> 409
      const submitPayload = {
        personalInfo: {
          fullName: 'Arjun Nair',
          email: 'arjun@example.com',
          dob: '15/06/1995',
          address: '12th Main, HSR Layout',
          city: 'Bangalore',
          state: 'Karnataka',
          pincode: '560102',
        },
        vehicleDetails: {
          vehicleType: 'BICYCLE',
          manufacturer: 'Hero',
          model: 'Sprint',
          color: 'Black',
        },
        drivingLicence: {
          licenceNumber: 'KA0120200012345',
          issuingState: 'Karnataka',
          expiryDate: '01/01/2030',
        },
        bankDetails: {
          accountHolderName: 'Arjun Nair',
          accountNumber: '12345678901234',
          ifscCode: 'SBIN0001234',
          bankName: 'State Bank of India',
        },
        documentSlots: ['dlFront', 'dlBack', 'profilePhoto'],
      };

      const submitRes = await fetch(`${srv.baseUrl}/api/v1/partner/onboarding/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${partnerToken}`,
        },
        body: JSON.stringify(submitPayload),
      });
      assert.equal(submitRes.status, 200);
      assert.equal((await submitRes.json()).accountStatus, 'UNDER_REVIEW');

      const dupRes = await fetch(`${srv.baseUrl}/api/v1/partner/onboarding/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${partnerToken}`,
        },
        body: JSON.stringify(submitPayload),
      });
      assert.equal(dupRes.status, 409);

      // 7. Legacy /partner/onboarding/admin/* routes are removed (404), preventing partner privilege confusion
      const legacyAdminRes = await fetch(
        `${srv.baseUrl}/api/v1/partner/onboarding/admin/${partnerId}/approve`,
        { method: 'POST', headers: { Authorization: `Bearer ${partnerToken}` } },
      );
      assert.equal(legacyAdminRes.status, 404);

      // 8. Resubmit works only when REJECTED (simulate rejection via repository)
      await srv.onboardingRepo.updateApplicationStatus({
        partnerId,
        accountStatus: 'REJECTED',
        rejectionReasons: ['DL front image is blurry'],
      });

      const resubmitRes = await fetch(`${srv.baseUrl}/api/v1/partner/onboarding/resubmit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${partnerToken}`,
        },
        body: JSON.stringify({ slots: ['dlFront'] }),
      });
      assert.equal(resubmitRes.status, 200);
      assert.equal((await resubmitRes.json()).accountStatus, 'UNDER_REVIEW');
    } finally {
      await srv.close();
    }
  });

  it('validates bank encryption key strength and fails closed when missing or invalid', () => {
    assert.throws(
      () => resolveAes256Key(''),
      (err) => err.code === 'ENCRYPTION_CONFIG_UNAVAILABLE',
    );
    assert.throws(
      () => resolveAes256Key('short-key'),
      (err) => err.code === 'ENCRYPTION_CONFIG_UNAVAILABLE',
    );
    assert.equal(resolveAes256Key(TEST_BANK_KEY).length, 32);
    assert.equal(resolveAes256Key(Buffer.alloc(32, 7).toString('base64')).length, 32);
    const cipher = encryptSensitiveText('987654321098', TEST_BANK_KEY);
    assert.equal(decryptSensitiveText(cipher, TEST_BANK_KEY), '987654321098');
  });
});
