import type { Pool } from 'pg';

export type SupportCategory =
  | 'ACCOUNT'
  | 'KYC'
  | 'PAYMENTS'
  | 'DELIVERY'
  | 'TECHNICAL_ISSUES'
  | 'OTHER';

export type SupportTicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export type SosRequestStatus =
  | 'RECORDED_PENDING_DISPATCH'
  | 'DISPATCHED'
  | 'ACKNOWLEDGED'
  | 'RESOLVED'
  | 'CANCELLED';

export interface SupportTicketRecord {
  id: string;
  partnerId: string;
  category: SupportCategory;
  subject: string;
  description: string;
  assignmentId: string | null;
  status: SupportTicketStatus;
  adminNotes: string | null;
  reviewedByAdminId: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SosRequestRecord {
  id: string;
  partnerId: string;
  assignmentId: string | null;
  latitude: number | null;
  longitude: number | null;
  note: string | null;
  status: SosRequestStatus;
  providerDispatched: boolean;
  providerReference: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PartnerSupportRepository {
  countRecentTickets(partnerId: string, since: Date): Promise<number>;
  createTicket(params: {
    partnerId: string;
    category: SupportCategory;
    subject: string;
    description: string;
    assignmentId?: string | null;
  }): Promise<SupportTicketRecord>;
  listTicketsForPartner(partnerId: string): Promise<SupportTicketRecord[]>;
  getTicketById(ticketId: string): Promise<SupportTicketRecord | null>;
  listAllTickets(status?: SupportTicketStatus): Promise<SupportTicketRecord[]>;
  updateTicketStatus(params: {
    ticketId: string;
    status: SupportTicketStatus;
    adminId: string;
    adminNotes?: string;
    now: Date;
  }): Promise<SupportTicketRecord | null>;

  getActiveSosForPartner(partnerId: string): Promise<SosRequestRecord | null>;
  createSosRequest(params: {
    partnerId: string;
    assignmentId?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    note?: string | null;
  }): Promise<SosRequestRecord>;
  markSosDispatched(params: {
    sosId: string;
    providerReference: string;
    now: Date;
  }): Promise<SosRequestRecord | null>;
  getSosById(sosId: string): Promise<SosRequestRecord | null>;
  recordSupportAudit(params: {
    actorId: string;
    actorRole: 'PARTNER' | 'ADMIN';
    targetPartnerId: string;
    action: string;
    metadata?: Record<string, unknown>;
  }): Promise<void>;
}

export class PgPartnerSupportRepository implements PartnerSupportRepository {
  constructor(private readonly pool: Pool) {}

  async countRecentTickets(partnerId: string, since: Date): Promise<number> {
    const res = await this.pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM partner_support_tickets WHERE partner_id = $1 AND created_at >= $2`,
      [partnerId, since],
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  async createTicket(params: {
    partnerId: string;
    category: SupportCategory;
    subject: string;
    description: string;
    assignmentId?: string | null;
  }): Promise<SupportTicketRecord> {
    const res = await this.pool.query(
      `INSERT INTO partner_support_tickets (partner_id, category, subject, description, assignment_id, status)
       VALUES ($1, $2, $3, $4, $5, 'OPEN')
       RETURNING *`,
      [
        params.partnerId,
        params.category,
        params.subject,
        params.description,
        params.assignmentId ?? null,
      ],
    );
    return mapTicketRow(res.rows[0]);
  }

  async listTicketsForPartner(partnerId: string): Promise<SupportTicketRecord[]> {
    const res = await this.pool.query(
      `SELECT * FROM partner_support_tickets WHERE partner_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [partnerId],
    );
    return res.rows.map(mapTicketRow);
  }

  async getTicketById(ticketId: string): Promise<SupportTicketRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM partner_support_tickets WHERE id = $1 LIMIT 1`,
      [ticketId],
    );
    return res.rows[0] ? mapTicketRow(res.rows[0]) : null;
  }

  async listAllTickets(status?: SupportTicketStatus): Promise<SupportTicketRecord[]> {
    const res = await this.pool.query(
      status
        ? `SELECT * FROM partner_support_tickets WHERE status = $1 ORDER BY created_at DESC LIMIT 100`
        : `SELECT * FROM partner_support_tickets ORDER BY created_at DESC LIMIT 100`,
      status ? [status] : [],
    );
    return res.rows.map(mapTicketRow);
  }

  async updateTicketStatus(params: {
    ticketId: string;
    status: SupportTicketStatus;
    adminId: string;
    adminNotes?: string;
    now: Date;
  }): Promise<SupportTicketRecord | null> {
    const res = await this.pool.query(
      `UPDATE partner_support_tickets
       SET status = $2::varchar,
           reviewed_by_admin_id = $3,
           admin_notes = COALESCE($4, admin_notes),
           resolved_at = CASE WHEN $2::varchar IN ('RESOLVED', 'CLOSED') THEN $5 ELSE resolved_at END,
           updated_at = $5
       WHERE id = $1
       RETURNING *`,
      [params.ticketId, params.status, params.adminId, params.adminNotes ?? null, params.now],
    );
    return res.rows[0] ? mapTicketRow(res.rows[0]) : null;
  }

  async getActiveSosForPartner(partnerId: string): Promise<SosRequestRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM partner_sos_requests
       WHERE partner_id = $1
         AND status IN ('RECORDED_PENDING_DISPATCH', 'DISPATCHED', 'ACKNOWLEDGED')
       ORDER BY created_at DESC
       LIMIT 1`,
      [partnerId],
    );
    return res.rows[0] ? mapSosRow(res.rows[0]) : null;
  }

  async createSosRequest(params: {
    partnerId: string;
    assignmentId?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    note?: string | null;
  }): Promise<SosRequestRecord> {
    const res = await this.pool.query(
      `INSERT INTO partner_sos_requests (partner_id, assignment_id, latitude, longitude, note, status, provider_dispatched)
       VALUES ($1, $2, $3, $4, $5, 'RECORDED_PENDING_DISPATCH', FALSE)
       RETURNING *`,
      [
        params.partnerId,
        params.assignmentId ?? null,
        params.latitude ?? null,
        params.longitude ?? null,
        params.note ?? null,
      ],
    );
    return mapSosRow(res.rows[0]);
  }

  async markSosDispatched(params: {
    sosId: string;
    providerReference: string;
    now: Date;
  }): Promise<SosRequestRecord | null> {
    const res = await this.pool.query(
      `UPDATE partner_sos_requests
       SET status = 'DISPATCHED',
           provider_dispatched = TRUE,
           provider_reference = $2,
           updated_at = $3
       WHERE id = $1
       RETURNING *`,
      [params.sosId, params.providerReference, params.now],
    );
    return res.rows[0] ? mapSosRow(res.rows[0]) : null;
  }

  async getSosById(sosId: string): Promise<SosRequestRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM partner_sos_requests WHERE id = $1 LIMIT 1`,
      [sosId],
    );
    return res.rows[0] ? mapSosRow(res.rows[0]) : null;
  }

  async recordSupportAudit(params: {
    actorId: string;
    actorRole: 'PARTNER' | 'ADMIN';
    targetPartnerId: string;
    action: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await this.pool.query(
      `INSERT INTO admin_audit_logs (actor_id, actor_role, target_partner_id, action, metadata_json)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [
        params.actorId,
        params.actorRole,
        params.targetPartnerId,
        params.action,
        JSON.stringify(params.metadata ?? {}),
      ],
    );
  }
}

function mapTicketRow(row: Record<string, unknown>): SupportTicketRecord {
  return {
    id: String(row.id),
    partnerId: String(row.partner_id),
    category: String(row.category) as SupportCategory,
    subject: String(row.subject),
    description: String(row.description),
    assignmentId: row.assignment_id ? String(row.assignment_id) : null,
    status: String(row.status) as SupportTicketStatus,
    adminNotes: row.admin_notes ? String(row.admin_notes) : null,
    reviewedByAdminId: row.reviewed_by_admin_id ? String(row.reviewed_by_admin_id) : null,
    resolvedAt: row.resolved_at ? new Date(String(row.resolved_at)) : null,
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
  };
}

function mapSosRow(row: Record<string, unknown>): SosRequestRecord {
  return {
    id: String(row.id),
    partnerId: String(row.partner_id),
    assignmentId: row.assignment_id ? String(row.assignment_id) : null,
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null,
    note: row.note ? String(row.note) : null,
    status: String(row.status) as SosRequestStatus,
    providerDispatched: Boolean(row.provider_dispatched),
    providerReference: row.provider_reference ? String(row.provider_reference) : null,
    resolvedAt: row.resolved_at ? new Date(String(row.resolved_at)) : null,
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
  };
}
