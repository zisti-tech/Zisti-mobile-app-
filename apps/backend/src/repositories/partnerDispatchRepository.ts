import type { Pool } from 'pg';
import { AppError } from '../types/errors';
import type { PartnerAccountStatus } from '../utils/partnerCrypto';

export type AssignmentStatus =
  | 'OFFERED'
  | 'EN_ROUTE_PICKUP'
  | 'AT_RESTAURANT'
  | 'PICKED_UP'
  | 'EN_ROUTE_DROP'
  | 'ARRIVED'
  | 'DELIVERED'
  | 'CANCELLED';

export const ACTIVE_ASSIGNMENT_STATUSES: ReadonlySet<AssignmentStatus> = new Set([
  'EN_ROUTE_PICKUP',
  'AT_RESTAURANT',
  'PICKED_UP',
  'EN_ROUTE_DROP',
  'ARRIVED',
]);

export interface DeliveryAssignmentRecord {
  id: string;
  externalOrderId: string;
  externalRestaurantId: string;
  partnerId: string | null;
  pickupName: string;
  pickupAddress: string;
  pickupLat: number | null;
  pickupLng: number | null;
  dropAddress: string;
  dropLat: number | null;
  dropLng: number | null;
  payoutAmount: number;
  status: AssignmentStatus;
  offerExpiresAt: Date | null;
  assignedAt: Date | null;
  acceptedAt: Date | null;
  rejectedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PartnerAvailabilityRecord {
  partnerId: string;
  accountStatus: PartnerAccountStatus;
  isOnline: boolean;
  updatedAt: Date;
}

export interface ExternalAssignmentInput {
  externalOrderId: string;
  externalRestaurantId: string;
  pickupName: string;
  pickupAddress: string;
  pickupLat?: number;
  pickupLng?: number;
  dropAddress: string;
  dropLat?: number;
  dropLng?: number;
  payoutAmount: number;
  offerExpiresAt?: Date | null;
  targetPartnerId?: string | null;
}

export interface PartnerDispatchRepository {
  getPartnerAvailability(partnerId: string): Promise<PartnerAvailabilityRecord | null>;
  setPartnerAvailability(
    partnerId: string,
    isOnline: boolean,
  ): Promise<PartnerAvailabilityRecord | null>;

  createExternalAssignmentIdempotent(
    input: ExternalAssignmentInput,
  ): Promise<{ assignment: DeliveryAssignmentRecord; created: boolean }>;

  listAvailableOffers(partnerId: string, now: Date): Promise<DeliveryAssignmentRecord[]>;
  getAssignmentById(assignmentId: string): Promise<DeliveryAssignmentRecord | null>;
  getActiveAssignmentForPartner(partnerId: string): Promise<DeliveryAssignmentRecord | null>;
  listDeliveryHistoryForPartner(params: {
    partnerId: string;
    status?: 'DELIVERED' | 'CANCELLED';
    from?: Date;
    to?: Date;
    limit: number;
    offset: number;
  }): Promise<{ items: DeliveryAssignmentRecord[]; total: number }>;

  acceptOfferAtomically(params: {
    offerId: string;
    partnerId: string;
    now: Date;
  }): Promise<DeliveryAssignmentRecord>;

  rejectOffer(params: {
    offerId: string;
    partnerId: string;
    reason?: string;
    now: Date;
  }): Promise<DeliveryAssignmentRecord>;
}

export class PgPartnerDispatchRepository implements PartnerDispatchRepository {
  constructor(private readonly pool: Pool) {}

  async getPartnerAvailability(partnerId: string): Promise<PartnerAvailabilityRecord | null> {
    const res = await this.pool.query(
      `SELECT id, account_status, is_online, updated_at
       FROM partners WHERE id = $1 LIMIT 1`,
      [partnerId],
    );
    const row = res.rows[0];
    return row ? mapAvailabilityRow(row) : null;
  }

  async setPartnerAvailability(
    partnerId: string,
    isOnline: boolean,
  ): Promise<PartnerAvailabilityRecord | null> {
    const res = await this.pool.query(
      `UPDATE partners
       SET is_online = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING id, account_status, is_online, updated_at`,
      [partnerId, isOnline],
    );
    const row = res.rows[0];
    return row ? mapAvailabilityRow(row) : null;
  }

  async createExternalAssignmentIdempotent(
    input: ExternalAssignmentInput,
  ): Promise<{ assignment: DeliveryAssignmentRecord; created: boolean }> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const insertRes = await client.query(
        `INSERT INTO delivery_assignments (
           external_order_id, external_restaurant_id, partner_id,
           pickup_name, pickup_address, pickup_lat, pickup_lng,
           drop_address, drop_lat, drop_lng, payout_amount,
           status, offer_expires_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'OFFERED', $12)
         ON CONFLICT (external_order_id) DO NOTHING
         RETURNING *`,
        [
          input.externalOrderId,
          input.externalRestaurantId,
          input.targetPartnerId ?? null,
          input.pickupName,
          input.pickupAddress,
          input.pickupLat ?? null,
          input.pickupLng ?? null,
          input.dropAddress,
          input.dropLat ?? null,
          input.dropLng ?? null,
          input.payoutAmount,
          input.offerExpiresAt ?? null,
        ],
      );

      if (insertRes.rows[0]) {
        const assignment = mapAssignmentRow(insertRes.rows[0]);
        await client.query(
          `INSERT INTO delivery_events (assignment_id, actor_type, actor_id, event_type, metadata_json)
           VALUES ($1, 'SYSTEM', 'external-dispatch', 'ASSIGNMENT_CREATED', $2::jsonb)`,
          [assignment.id, JSON.stringify({ externalOrderId: input.externalOrderId })],
        );
        await client.query('COMMIT');
        return { assignment, created: true };
      }

      const existingRes = await client.query(
        `SELECT * FROM delivery_assignments WHERE external_order_id = $1 LIMIT 1`,
        [input.externalOrderId],
      );
      await client.query('COMMIT');
      return { assignment: mapAssignmentRow(existingRes.rows[0]), created: false };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async listAvailableOffers(partnerId: string, now: Date): Promise<DeliveryAssignmentRecord[]> {
    const res = await this.pool.query(
      `SELECT * FROM delivery_assignments
       WHERE status = 'OFFERED'
         AND (offer_expires_at IS NULL OR offer_expires_at > $2)
         AND (partner_id IS NULL OR partner_id = $1)
       ORDER BY created_at DESC
       LIMIT 20`,
      [partnerId, now],
    );
    return res.rows.map(mapAssignmentRow);
  }

  async getAssignmentById(assignmentId: string): Promise<DeliveryAssignmentRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM delivery_assignments WHERE id = $1 LIMIT 1`,
      [assignmentId],
    );
    return res.rows[0] ? mapAssignmentRow(res.rows[0]) : null;
  }

  async getActiveAssignmentForPartner(partnerId: string): Promise<DeliveryAssignmentRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM delivery_assignments
       WHERE partner_id = $1
         AND status IN ('EN_ROUTE_PICKUP', 'AT_RESTAURANT', 'PICKED_UP', 'EN_ROUTE_DROP', 'ARRIVED')
       ORDER BY assigned_at DESC NULLS LAST
       LIMIT 1`,
      [partnerId],
    );
    return res.rows[0] ? mapAssignmentRow(res.rows[0]) : null;
  }

  async listDeliveryHistoryForPartner(params: {
    partnerId: string;
    status?: 'DELIVERED' | 'CANCELLED';
    from?: Date;
    to?: Date;
    limit: number;
    offset: number;
  }): Promise<{ items: DeliveryAssignmentRecord[]; total: number }> {
    const conditions = [
      'partner_id = $1',
      params.status ? 'status = $2' : `status IN ('DELIVERED', 'CANCELLED')`,
    ];
    const values: unknown[] = params.status
      ? [params.partnerId, params.status]
      : [params.partnerId];

    if (params.from) {
      values.push(params.from);
      conditions.push(`COALESCE(completed_at, updated_at) >= $${values.length}`);
    }
    if (params.to) {
      values.push(params.to);
      conditions.push(`COALESCE(completed_at, updated_at) <= $${values.length}`);
    }

    const whereClause = conditions.join(' AND ');
    const countRes = await this.pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM delivery_assignments WHERE ${whereClause}`,
      values,
    );
    const total = Number(countRes.rows[0]?.cnt ?? 0);

    const listValues = [...values, params.limit, params.offset];
    const res = await this.pool.query(
      `SELECT * FROM delivery_assignments
       WHERE ${whereClause}
       ORDER BY COALESCE(completed_at, updated_at) DESC
       LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
      listValues,
    );
    return {
      items: res.rows.map(mapAssignmentRow),
      total,
    };
  }

  async acceptOfferAtomically(params: {
    offerId: string;
    partnerId: string;
    now: Date;
  }): Promise<DeliveryAssignmentRecord> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const activeCheck = await client.query(
        `SELECT id FROM delivery_assignments
         WHERE partner_id = $1
           AND status IN ('EN_ROUTE_PICKUP', 'AT_RESTAURANT', 'PICKED_UP', 'EN_ROUTE_DROP', 'ARRIVED')
         FOR UPDATE`,
        [params.partnerId],
      );
      if (activeCheck.rows.length > 0) {
        throw new AppError(
          409,
          'ACTIVE_ASSIGNMENT_EXISTS',
          'Complete your current active delivery before accepting another offer.',
        );
      }

      const offerRes = await client.query(
        `SELECT * FROM delivery_assignments WHERE id = $1 FOR UPDATE`,
        [params.offerId],
      );
      const row = offerRes.rows[0];
      if (!row) {
        throw new AppError(404, 'OFFER_NOT_FOUND', 'Delivery offer not found.');
      }

      const offer = mapAssignmentRow(row);
      if (offer.status !== 'OFFERED') {
        throw new AppError(409, 'OFFER_ALREADY_CLAIMED', 'This delivery offer is no longer available.');
      }
      if (offer.partnerId && offer.partnerId !== params.partnerId) {
        throw new AppError(403, 'FORBIDDEN', 'This offer is not assigned to your account.');
      }
      if (offer.offerExpiresAt && offer.offerExpiresAt.getTime() <= params.now.getTime()) {
        throw new AppError(410, 'OFFER_EXPIRED', 'This delivery offer has expired.');
      }

      const updateRes = await client.query(
        `UPDATE delivery_assignments
         SET partner_id = $2,
             status = 'EN_ROUTE_PICKUP',
             accepted_at = $3,
             assigned_at = $3,
             updated_at = $3
         WHERE id = $1 AND status = 'OFFERED'
         RETURNING *`,
        [params.offerId, params.partnerId, params.now],
      );

      const updated = mapAssignmentRow(updateRes.rows[0]);
      await client.query(
        `INSERT INTO delivery_events (assignment_id, actor_type, actor_id, event_type)
         VALUES ($1, 'PARTNER', $2, 'OFFER_ACCEPTED')`,
        [updated.id, params.partnerId],
      );
      await client.query('COMMIT');
      return updated;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async rejectOffer(params: {
    offerId: string;
    partnerId: string;
    reason?: string;
    now: Date;
  }): Promise<DeliveryAssignmentRecord> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const offerRes = await client.query(
        `SELECT * FROM delivery_assignments WHERE id = $1 FOR UPDATE`,
        [params.offerId],
      );
      const row = offerRes.rows[0];
      if (!row) {
        throw new AppError(404, 'OFFER_NOT_FOUND', 'Delivery offer not found.');
      }
      const offer = mapAssignmentRow(row);
      if (offer.partnerId && offer.partnerId !== params.partnerId) {
        throw new AppError(403, 'FORBIDDEN', 'This offer is not assigned to your account.');
      }
      if (offer.status !== 'OFFERED') {
        throw new AppError(409, 'OFFER_ALREADY_CLAIMED', 'This offer can no longer be rejected.');
      }

      const updateRes = await client.query(
        `UPDATE delivery_assignments
         SET partner_id = CASE WHEN partner_id = $2 THEN NULL ELSE partner_id END,
             rejected_at = $3,
             updated_at = $3
         WHERE id = $1
         RETURNING *`,
        [params.offerId, params.partnerId, params.now],
      );

      await client.query(
        `INSERT INTO delivery_events (assignment_id, actor_type, actor_id, event_type, metadata_json)
         VALUES ($1, 'PARTNER', $2, 'OFFER_REJECTED', $3::jsonb)`,
        [
          params.offerId,
          params.partnerId,
          JSON.stringify(params.reason ? { reason: params.reason } : {}),
        ],
      );
      await client.query('COMMIT');
      return mapAssignmentRow(updateRes.rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

function mapAvailabilityRow(row: Record<string, unknown>): PartnerAvailabilityRecord {
  return {
    partnerId: String(row.id),
    accountStatus: String(row.account_status) as PartnerAccountStatus,
    isOnline: Boolean(row.is_online),
    updatedAt: new Date(String(row.updated_at)),
  };
}

function mapAssignmentRow(row: Record<string, unknown>): DeliveryAssignmentRecord {
  return {
    id: String(row.id),
    externalOrderId: String(row.external_order_id),
    externalRestaurantId: String(row.external_restaurant_id),
    partnerId: row.partner_id ? String(row.partner_id) : null,
    pickupName: String(row.pickup_name),
    pickupAddress: String(row.pickup_address),
    pickupLat: row.pickup_lat !== null && row.pickup_lat !== undefined ? Number(row.pickup_lat) : null,
    pickupLng: row.pickup_lng !== null && row.pickup_lng !== undefined ? Number(row.pickup_lng) : null,
    dropAddress: String(row.drop_address),
    dropLat: row.drop_lat !== null && row.drop_lat !== undefined ? Number(row.drop_lat) : null,
    dropLng: row.drop_lng !== null && row.drop_lng !== undefined ? Number(row.drop_lng) : null,
    payoutAmount: Number(row.payout_amount),
    status: String(row.status) as AssignmentStatus,
    offerExpiresAt: row.offer_expires_at ? new Date(String(row.offer_expires_at)) : null,
    assignedAt: row.assigned_at ? new Date(String(row.assigned_at)) : null,
    acceptedAt: row.accepted_at ? new Date(String(row.accepted_at)) : null,
    rejectedAt: row.rejected_at ? new Date(String(row.rejected_at)) : null,
    completedAt: row.completed_at ? new Date(String(row.completed_at)) : null,
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
  };
}
