import type { Pool } from 'pg';
import type { PartnerAccountStatus } from '../utils/partnerCrypto';
import type {
  DocumentSlotKey,
  DocumentStatus,
  VehicleType,
} from './partnerOnboardingRepository';

export interface AdminUserRecord {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  isActive: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
}

export interface AdminSessionRecord {
  id: string;
  adminId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface AdminAuditInput {
  actorId: string | null;
  actorRole: 'ADMIN' | 'PARTNER' | 'ANONYMOUS' | 'SYSTEM';
  targetPartnerId?: string | null;
  action: string;
  metadata?: Record<string, unknown>;
}

export interface AdminPartnerListItem {
  id: string;
  fullName: string;
  phone: string;
  accountStatus: PartnerAccountStatus;
  isOnline: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminPartnerDetailRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  dob: string | null;
  residentialAddress: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  accountStatus: PartnerAccountStatus;
  isOnline: boolean;
  bankName: string | null;
  bankAccountLast4: string | null;
  bankIfsc: string | null;
  bankVerificationStatus: string;
  rejectionReasons: string[];
  reviewedByAdminId: string | null;
  reviewedAt: Date | null;
  vehicle: {
    vehicleType: VehicleType;
    registrationNumber: string | null;
    manufacturer: string | null;
    model: string | null;
    color: string | null;
    verificationStatus: DocumentStatus;
  } | null;
  documents: {
    id: string;
    slotKey: DocumentSlotKey;
    mimeType: string;
    sizeBytes: number;
    status: DocumentStatus;
    expiryDate: string | null;
    rejectionReason: string | null;
  }[];
}

export interface AdminRepository {
  findAdminByEmail(email: string): Promise<AdminUserRecord | null>;
  findAdminById(adminId: string): Promise<AdminUserRecord | null>;
  createAdmin(params: {
    email: string;
    fullName: string;
    passwordHash: string;
  }): Promise<AdminUserRecord>;
  recordFailedLogin(
    adminId: string,
    attempts: number,
    lockedUntil: Date | null,
  ): Promise<void>;
  resetLoginState(adminId: string, now: Date): Promise<void>;

  createAdminSession(params: {
    adminId: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<AdminSessionRecord>;
  findAdminSessionByRefreshHash(hash: string): Promise<AdminSessionRecord | null>;
  findAdminSessionById(sessionId: string): Promise<AdminSessionRecord | null>;
  rotateAdminSession(
    sessionId: string,
    newRefreshHash: string,
    newExpiresAt: Date,
  ): Promise<AdminSessionRecord | null>;
  revokeAdminSession(sessionId: string): Promise<void>;

  recordAuditLog(entry: AdminAuditInput): Promise<void>;

  listPartners(params: {
    status?: PartnerAccountStatus;
    limit: number;
    offset: number;
  }): Promise<{ items: AdminPartnerListItem[]; total: number }>;
  getPartnerDetail(partnerId: string): Promise<AdminPartnerDetailRecord | null>;
  updatePartnerStatus(params: {
    partnerId: string;
    accountStatus: PartnerAccountStatus;
    isOnline?: boolean;
    rejectionReasons?: string[];
    adminId: string;
    now: Date;
    markDocsStatus?: DocumentStatus;
  }): Promise<void>;
}

export class PgAdminRepository implements AdminRepository {
  constructor(private readonly pool: Pool) {}

  async findAdminByEmail(email: string): Promise<AdminUserRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM admin_users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    return res.rows[0] ? mapAdminRow(res.rows[0]) : null;
  }

  async findAdminById(adminId: string): Promise<AdminUserRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM admin_users WHERE id = $1 LIMIT 1`,
      [adminId],
    );
    return res.rows[0] ? mapAdminRow(res.rows[0]) : null;
  }

  async createAdmin(params: {
    email: string;
    fullName: string;
    passwordHash: string;
  }): Promise<AdminUserRecord> {
    const res = await this.pool.query(
      `INSERT INTO admin_users (email, full_name, password_hash)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [params.email.toLowerCase(), params.fullName, params.passwordHash],
    );
    return mapAdminRow(res.rows[0]);
  }

  async recordFailedLogin(
    adminId: string,
    attempts: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    await this.pool.query(
      `UPDATE admin_users
       SET failed_login_attempts = $2, locked_until = $3, updated_at = NOW()
       WHERE id = $1`,
      [adminId, attempts, lockedUntil],
    );
  }

  async resetLoginState(adminId: string, now: Date): Promise<void> {
    await this.pool.query(
      `UPDATE admin_users
       SET failed_login_attempts = 0, locked_until = NULL, last_login_at = $2, updated_at = $2
       WHERE id = $1`,
      [adminId, now],
    );
  }

  async createAdminSession(params: {
    adminId: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<AdminSessionRecord> {
    const res = await this.pool.query(
      `INSERT INTO admin_sessions (admin_id, refresh_token_hash, expires_at)
       VALUES ($1, $2, $3)
       RETURNING id, admin_id, refresh_token_hash, expires_at, revoked_at`,
      [params.adminId, params.refreshTokenHash, params.expiresAt],
    );
    return mapSessionRow(res.rows[0]);
  }

  async findAdminSessionByRefreshHash(hash: string): Promise<AdminSessionRecord | null> {
    const res = await this.pool.query(
      `SELECT id, admin_id, refresh_token_hash, expires_at, revoked_at
       FROM admin_sessions WHERE refresh_token_hash = $1 LIMIT 1`,
      [hash],
    );
    return res.rows[0] ? mapSessionRow(res.rows[0]) : null;
  }

  async findAdminSessionById(sessionId: string): Promise<AdminSessionRecord | null> {
    const res = await this.pool.query(
      `SELECT id, admin_id, refresh_token_hash, expires_at, revoked_at
       FROM admin_sessions WHERE id = $1 LIMIT 1`,
      [sessionId],
    );
    return res.rows[0] ? mapSessionRow(res.rows[0]) : null;
  }

  async rotateAdminSession(
    sessionId: string,
    newRefreshHash: string,
    newExpiresAt: Date,
  ): Promise<AdminSessionRecord | null> {
    const res = await this.pool.query(
      `UPDATE admin_sessions
       SET refresh_token_hash = $2, expires_at = $3
       WHERE id = $1 AND revoked_at IS NULL
       RETURNING id, admin_id, refresh_token_hash, expires_at, revoked_at`,
      [sessionId, newRefreshHash, newExpiresAt],
    );
    return res.rows[0] ? mapSessionRow(res.rows[0]) : null;
  }

  async revokeAdminSession(sessionId: string): Promise<void> {
    await this.pool.query(
      `UPDATE admin_sessions SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL`,
      [sessionId],
    );
  }

  async recordAuditLog(entry: AdminAuditInput): Promise<void> {
    await this.pool.query(
      `INSERT INTO admin_audit_logs (actor_id, actor_role, target_partner_id, action, metadata_json)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [
        entry.actorId,
        entry.actorRole,
        entry.targetPartnerId ?? null,
        entry.action,
        JSON.stringify(entry.metadata ?? {}),
      ],
    );
  }

  async listPartners(params: {
    status?: PartnerAccountStatus;
    limit: number;
    offset: number;
  }): Promise<{ items: AdminPartnerListItem[]; total: number }> {
    const countRes = await this.pool.query<{ cnt: string }>(
      params.status
        ? `SELECT COUNT(*)::text AS cnt FROM partners WHERE account_status = $1`
        : `SELECT COUNT(*)::text AS cnt FROM partners`,
      params.status ? [params.status] : [],
    );
    const total = Number(countRes.rows[0]?.cnt ?? 0);

    const listRes = await this.pool.query(
      params.status
        ? `SELECT id, full_name, phone, account_status, is_online, created_at, updated_at
           FROM partners WHERE account_status = $1
           ORDER BY updated_at DESC LIMIT $2 OFFSET $3`
        : `SELECT id, full_name, phone, account_status, is_online, created_at, updated_at
           FROM partners
           ORDER BY updated_at DESC LIMIT $1 OFFSET $2`,
      params.status ? [params.status, params.limit, params.offset] : [params.limit, params.offset],
    );

    return {
      total,
      items: listRes.rows.map((r) => ({
        id: String(r.id),
        fullName: String(r.full_name),
        phone: String(r.phone),
        accountStatus: String(r.account_status) as PartnerAccountStatus,
        isOnline: Boolean(r.is_online),
        createdAt: new Date(String(r.created_at)),
        updatedAt: new Date(String(r.updated_at)),
      })),
    };
  }

  async getPartnerDetail(partnerId: string): Promise<AdminPartnerDetailRecord | null> {
    const pRes = await this.pool.query(
      `SELECT id, full_name, phone, email, dob, residential_address, city, state, pincode,
              account_status, is_online, bank_name, bank_account_last4, bank_ifsc,
              bank_verification_status, rejection_reasons, reviewed_by_admin_id, reviewed_at
       FROM partners WHERE id = $1 LIMIT 1`,
      [partnerId],
    );
    const p = pRes.rows[0];
    if (!p) return null;

    const [vRes, dRes] = await Promise.all([
      this.pool.query(
        `SELECT vehicle_type, registration_number, manufacturer, model, color, verification_status
         FROM partner_vehicles WHERE partner_id = $1 LIMIT 1`,
        [partnerId],
      ),
      this.pool.query(
        `SELECT id, slot_key, mime_type, size_bytes, status, expiry_date, rejection_reason
         FROM partner_documents WHERE partner_id = $1`,
        [partnerId],
      ),
    ]);

    const v = vRes.rows[0];
    return {
      id: String(p.id),
      fullName: String(p.full_name),
      phone: String(p.phone),
      email: p.email ? String(p.email) : null,
      dob: p.dob ? String(p.dob) : null,
      residentialAddress: p.residential_address ? String(p.residential_address) : null,
      city: p.city ? String(p.city) : null,
      state: p.state ? String(p.state) : null,
      pincode: p.pincode ? String(p.pincode) : null,
      accountStatus: String(p.account_status) as PartnerAccountStatus,
      isOnline: Boolean(p.is_online),
      bankName: p.bank_name ? String(p.bank_name) : null,
      bankAccountLast4: p.bank_account_last4 ? String(p.bank_account_last4) : null,
      bankIfsc: p.bank_ifsc ? String(p.bank_ifsc) : null,
      bankVerificationStatus: String(p.bank_verification_status || 'UNCONFIGURED'),
      rejectionReasons: Array.isArray(p.rejection_reasons)
        ? p.rejection_reasons.map(String)
        : [],
      reviewedByAdminId: p.reviewed_by_admin_id ? String(p.reviewed_by_admin_id) : null,
      reviewedAt: p.reviewed_at ? new Date(String(p.reviewed_at)) : null,
      vehicle: v
        ? {
            vehicleType: String(v.vehicle_type) as VehicleType,
            registrationNumber: v.registration_number ? String(v.registration_number) : null,
            manufacturer: v.manufacturer ? String(v.manufacturer) : null,
            model: v.model ? String(v.model) : null,
            color: v.color ? String(v.color) : null,
            verificationStatus: String(v.verification_status) as DocumentStatus,
          }
        : null,
      documents: dRes.rows.map((d) => ({
        id: String(d.id),
        slotKey: String(d.slot_key) as DocumentSlotKey,
        mimeType: String(d.mime_type),
        sizeBytes: Number(d.size_bytes),
        status: String(d.status) as DocumentStatus,
        expiryDate: d.expiry_date ? String(d.expiry_date) : null,
        rejectionReason: d.rejection_reason ? String(d.rejection_reason) : null,
      })),
    };
  }

  async updatePartnerStatus(params: {
    partnerId: string;
    accountStatus: PartnerAccountStatus;
    isOnline?: boolean;
    rejectionReasons?: string[];
    adminId: string;
    now: Date;
    markDocsStatus?: DocumentStatus;
  }): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE partners
         SET account_status = $2,
             is_online = COALESCE($3, is_online),
             rejection_reasons = COALESCE($4::jsonb, rejection_reasons),
             reviewed_by_admin_id = $5,
             reviewed_at = $6,
             updated_at = $6
         WHERE id = $1`,
        [
          params.partnerId,
          params.accountStatus,
          params.isOnline ?? null,
          params.rejectionReasons ? JSON.stringify(params.rejectionReasons) : null,
          params.adminId,
          params.now,
        ],
      );
      if (params.markDocsStatus) {
        await client.query(
          `UPDATE partner_documents
           SET status = $2, reviewed_by_admin_id = $3, reviewed_at = $4, updated_at = $4
           WHERE partner_id = $1`,
          [params.partnerId, params.markDocsStatus, params.adminId, params.now],
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

function mapAdminRow(row: Record<string, unknown>): AdminUserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    passwordHash: String(row.password_hash),
    isActive: Boolean(row.is_active),
    failedLoginAttempts: Number(row.failed_login_attempts ?? 0),
    lockedUntil: row.locked_until ? new Date(String(row.locked_until)) : null,
    lastLoginAt: row.last_login_at ? new Date(String(row.last_login_at)) : null,
  };
}

function mapSessionRow(row: Record<string, unknown>): AdminSessionRecord {
  return {
    id: String(row.id),
    adminId: String(row.admin_id),
    refreshTokenHash: String(row.refresh_token_hash),
    expiresAt: new Date(String(row.expires_at)),
    revokedAt: row.revoked_at ? new Date(String(row.revoked_at)) : null,
  };
}
