import type { Pool } from 'pg';
import type { PartnerAccountStatus } from '../utils/partnerCrypto';

export interface PartnerRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  accountStatus: PartnerAccountStatus;
}

export interface OtpChallengeRecord {
  id: string;
  phone: string;
  otpHash: string;
  expiresAt: Date;
  attempts: number;
  maxAttempts: number;
  resendAvailableAt: Date;
  verifiedAt: Date | null;
  createdAt: Date;
}

export interface PartnerSessionRecord {
  id: string;
  partnerId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface PartnerAuthRepository {
  findPartnerByPhone(phone: string): Promise<PartnerRecord | null>;
  findPartnerById(id: string): Promise<PartnerRecord | null>;
  createPartner(params: {
    name: string;
    phone: string;
    email?: string;
  }): Promise<PartnerRecord>;

  getLatestOtpChallenge(phone: string): Promise<OtpChallengeRecord | null>;
  countRecentOtpChallenges(phone: string, since: Date): Promise<number>;
  createOtpChallenge(params: {
    phone: string;
    otpHash: string;
    expiresAt: Date;
    maxAttempts: number;
    resendAvailableAt: Date;
  }): Promise<OtpChallengeRecord>;
  incrementOtpAttempts(id: string): Promise<OtpChallengeRecord | null>;
  markOtpVerified(id: string): Promise<void>;

  createSession(params: {
    partnerId: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<PartnerSessionRecord>;
  findSessionByRefreshHash(refreshTokenHash: string): Promise<PartnerSessionRecord | null>;
  findSessionById(sessionId: string): Promise<PartnerSessionRecord | null>;
  rotateSession(
    sessionId: string,
    newRefreshTokenHash: string,
    newExpiresAt: Date,
  ): Promise<PartnerSessionRecord | null>;
  revokeSession(sessionId: string): Promise<void>;
}

export class PgPartnerAuthRepository implements PartnerAuthRepository {
  constructor(private readonly pool: Pool) {}

  async findPartnerByPhone(phone: string): Promise<PartnerRecord | null> {
    const res = await this.pool.query(
      `SELECT id, full_name, phone, email, account_status
       FROM partners WHERE phone = $1 LIMIT 1`,
      [phone],
    );
    const row = res.rows[0];
    return row ? mapPartnerRow(row) : null;
  }

  async findPartnerById(id: string): Promise<PartnerRecord | null> {
    const res = await this.pool.query(
      `SELECT id, full_name, phone, email, account_status
       FROM partners WHERE id = $1 LIMIT 1`,
      [id],
    );
    const row = res.rows[0];
    return row ? mapPartnerRow(row) : null;
  }

  async createPartner(params: {
    name: string;
    phone: string;
    email?: string;
  }): Promise<PartnerRecord> {
    const res = await this.pool.query(
      `INSERT INTO partners (full_name, phone, email, account_status)
       VALUES ($1, $2, $3, 'REGISTERED')
       RETURNING id, full_name, phone, email, account_status`,
      [params.name, params.phone, params.email ?? null],
    );
    return mapPartnerRow(res.rows[0]);
  }

  async getLatestOtpChallenge(phone: string): Promise<OtpChallengeRecord | null> {
    const res = await this.pool.query(
      `SELECT id, phone, otp_hash, expires_at, attempts, max_attempts, resend_available_at, verified_at, created_at
       FROM partner_otp_challenges
       WHERE phone = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [phone],
    );
    const row = res.rows[0];
    return row ? mapOtpRow(row) : null;
  }

  async countRecentOtpChallenges(phone: string, since: Date): Promise<number> {
    const res = await this.pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM partner_otp_challenges
       WHERE phone = $1 AND created_at >= $2`,
      [phone, since],
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  async createOtpChallenge(params: {
    phone: string;
    otpHash: string;
    expiresAt: Date;
    maxAttempts: number;
    resendAvailableAt: Date;
  }): Promise<OtpChallengeRecord> {
    const res = await this.pool.query(
      `INSERT INTO partner_otp_challenges (phone, otp_hash, expires_at, max_attempts, resend_available_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, phone, otp_hash, expires_at, attempts, max_attempts, resend_available_at, verified_at, created_at`,
      [
        params.phone,
        params.otpHash,
        params.expiresAt,
        params.maxAttempts,
        params.resendAvailableAt,
      ],
    );
    return mapOtpRow(res.rows[0]);
  }

  async incrementOtpAttempts(id: string): Promise<OtpChallengeRecord | null> {
    const res = await this.pool.query(
      `UPDATE partner_otp_challenges
       SET attempts = attempts + 1
       WHERE id = $1
       RETURNING id, phone, otp_hash, expires_at, attempts, max_attempts, resend_available_at, verified_at, created_at`,
      [id],
    );
    const row = res.rows[0];
    return row ? mapOtpRow(row) : null;
  }

  async markOtpVerified(id: string): Promise<void> {
    await this.pool.query(
      `UPDATE partner_otp_challenges SET verified_at = NOW() WHERE id = $1`,
      [id],
    );
  }

  async createSession(params: {
    partnerId: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<PartnerSessionRecord> {
    const res = await this.pool.query(
      `INSERT INTO partner_sessions (partner_id, refresh_token_hash, expires_at)
       VALUES ($1, $2, $3)
       RETURNING id, partner_id, refresh_token_hash, expires_at, revoked_at, created_at`,
      [params.partnerId, params.refreshTokenHash, params.expiresAt],
    );
    return mapSessionRow(res.rows[0]);
  }

  async findSessionByRefreshHash(refreshTokenHash: string): Promise<PartnerSessionRecord | null> {
    const res = await this.pool.query(
      `SELECT id, partner_id, refresh_token_hash, expires_at, revoked_at, created_at
       FROM partner_sessions
       WHERE refresh_token_hash = $1
       LIMIT 1`,
      [refreshTokenHash],
    );
    const row = res.rows[0];
    return row ? mapSessionRow(row) : null;
  }

  async findSessionById(sessionId: string): Promise<PartnerSessionRecord | null> {
    const res = await this.pool.query(
      `SELECT id, partner_id, refresh_token_hash, expires_at, revoked_at, created_at
       FROM partner_sessions
       WHERE id = $1
       LIMIT 1`,
      [sessionId],
    );
    const row = res.rows[0];
    return row ? mapSessionRow(row) : null;
  }

  async rotateSession(
    sessionId: string,
    newRefreshTokenHash: string,
    newExpiresAt: Date,
  ): Promise<PartnerSessionRecord | null> {
    const res = await this.pool.query(
      `UPDATE partner_sessions
       SET refresh_token_hash = $2, expires_at = $3
       WHERE id = $1 AND revoked_at IS NULL
       RETURNING id, partner_id, refresh_token_hash, expires_at, revoked_at, created_at`,
      [sessionId, newRefreshTokenHash, newExpiresAt],
    );
    const row = res.rows[0];
    return row ? mapSessionRow(row) : null;
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.pool.query(
      `UPDATE partner_sessions SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL`,
      [sessionId],
    );
  }
}

function mapPartnerRow(row: Record<string, unknown>): PartnerRecord {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    phone: String(row.phone),
    email: row.email ? String(row.email) : null,
    accountStatus: String(row.account_status) as PartnerAccountStatus,
  };
}

function mapOtpRow(row: Record<string, unknown>): OtpChallengeRecord {
  return {
    id: String(row.id),
    phone: String(row.phone),
    otpHash: String(row.otp_hash),
    expiresAt: new Date(String(row.expires_at)),
    attempts: Number(row.attempts),
    maxAttempts: Number(row.max_attempts),
    resendAvailableAt: new Date(String(row.resend_available_at)),
    verifiedAt: row.verified_at ? new Date(String(row.verified_at)) : null,
    createdAt: new Date(String(row.created_at)),
  };
}

function mapSessionRow(row: Record<string, unknown>): PartnerSessionRecord {
  return {
    id: String(row.id),
    partnerId: String(row.partner_id),
    refreshTokenHash: String(row.refresh_token_hash),
    expiresAt: new Date(String(row.expires_at)),
    revokedAt: row.revoked_at ? new Date(String(row.revoked_at)) : null,
    createdAt: new Date(String(row.created_at)),
  };
}
