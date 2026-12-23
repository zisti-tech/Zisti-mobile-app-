import type { Pool } from 'pg';
import type { DeliveryAssignmentRecord } from './partnerDispatchRepository';

export type PushPlatform = 'ios' | 'android';

export interface PartnerPushTokenRecord {
  id: string;
  partnerId: string;
  pushToken: string;
  platform: PushPlatform;
  deviceId: string | null;
  isActive: boolean;
  lastSeenAt: Date;
}

export interface EligibleOfferTarget {
  partnerId: string;
  pushToken: string;
}

export interface PartnerNotificationRepository {
  upsertPushToken(params: {
    partnerId: string;
    pushToken: string;
    platform: PushPlatform;
    deviceId?: string;
  }): Promise<PartnerPushTokenRecord>;

  removePushToken(params: { partnerId: string; pushToken: string }): Promise<boolean>;
  removeAllTokensForPartner(partnerId: string): Promise<void>;
  countActiveTokens(partnerId: string): Promise<number>;

  getOfferAssignment(assignmentId: string): Promise<DeliveryAssignmentRecord | null>;
  findEligibleTargetsForOffer(
    assignmentId: string,
    targetPartnerId: string | null,
  ): Promise<EligibleOfferTarget[]>;
  markOfferNotified(assignmentId: string, partnerIds: string[]): Promise<void>;
}

export class PgPartnerNotificationRepository implements PartnerNotificationRepository {
  constructor(private readonly pool: Pool) {}

  async upsertPushToken(params: {
    partnerId: string;
    pushToken: string;
    platform: PushPlatform;
    deviceId?: string;
  }): Promise<PartnerPushTokenRecord> {
    const res = await this.pool.query(
      `INSERT INTO partner_push_tokens (partner_id, push_token, platform, device_id, is_active, last_seen_at, updated_at)
       VALUES ($1, $2, $3, $4, TRUE, NOW(), NOW())
       ON CONFLICT (push_token) DO UPDATE SET
         partner_id = EXCLUDED.partner_id,
         platform = EXCLUDED.platform,
         device_id = COALESCE(EXCLUDED.device_id, partner_push_tokens.device_id),
         is_active = TRUE,
         last_seen_at = NOW(),
         updated_at = NOW()
       RETURNING id, partner_id, push_token, platform, device_id, is_active, last_seen_at`,
      [params.partnerId, params.pushToken, params.platform, params.deviceId ?? null],
    );
    return mapTokenRow(res.rows[0]);
  }

  async removePushToken(params: { partnerId: string; pushToken: string }): Promise<boolean> {
    const res = await this.pool.query(
      `DELETE FROM partner_push_tokens
       WHERE partner_id = $1 AND push_token = $2`,
      [params.partnerId, params.pushToken],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async removeAllTokensForPartner(partnerId: string): Promise<void> {
    await this.pool.query(
      `DELETE FROM partner_push_tokens WHERE partner_id = $1`,
      [partnerId],
    );
  }

  async countActiveTokens(partnerId: string): Promise<number> {
    const res = await this.pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM partner_push_tokens
       WHERE partner_id = $1 AND is_active = TRUE`,
      [partnerId],
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  async getOfferAssignment(assignmentId: string): Promise<DeliveryAssignmentRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM delivery_assignments WHERE id = $1 LIMIT 1`,
      [assignmentId],
    );
    const r = res.rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      externalOrderId: String(r.external_order_id),
      externalRestaurantId: String(r.external_restaurant_id),
      partnerId: r.partner_id ? String(r.partner_id) : null,
      pickupName: String(r.pickup_name),
      pickupAddress: String(r.pickup_address),
      pickupLat: r.pickup_lat !== null ? Number(r.pickup_lat) : null,
      pickupLng: r.pickup_lng !== null ? Number(r.pickup_lng) : null,
      dropAddress: String(r.drop_address),
      dropLat: r.drop_lat !== null ? Number(r.drop_lat) : null,
      dropLng: r.drop_lng !== null ? Number(r.drop_lng) : null,
      payoutAmount: Number(r.payout_amount),
      status: String(r.status) as DeliveryAssignmentRecord['status'],
      offerExpiresAt: r.offer_expires_at ? new Date(String(r.offer_expires_at)) : null,
      assignedAt: r.assigned_at ? new Date(String(r.assigned_at)) : null,
      acceptedAt: r.accepted_at ? new Date(String(r.accepted_at)) : null,
      rejectedAt: r.rejected_at ? new Date(String(r.rejected_at)) : null,
      completedAt: r.completed_at ? new Date(String(r.completed_at)) : null,
      createdAt: new Date(String(r.created_at)),
      updatedAt: new Date(String(r.updated_at)),
    };
  }

  async findEligibleTargetsForOffer(
    assignmentId: string,
    targetPartnerId: string | null,
  ): Promise<EligibleOfferTarget[]> {
    const res = await this.pool.query<{ partner_id: string; push_token: string }>(
      `SELECT t.partner_id, t.push_token
       FROM partner_push_tokens t
       JOIN partners p ON p.id = t.partner_id
       LEFT JOIN partner_offer_notifications n
         ON n.assignment_id = $1 AND n.partner_id = t.partner_id
       WHERE t.is_active = TRUE
         AND p.account_status = 'APPROVED'
         AND p.is_online = TRUE
         AND n.id IS NULL
         AND ($2::uuid IS NULL OR p.id = $2::uuid)`,
      [assignmentId, targetPartnerId],
    );
    return res.rows.map((r) => ({
      partnerId: String(r.partner_id),
      pushToken: String(r.push_token),
    }));
  }

  async markOfferNotified(assignmentId: string, partnerIds: string[]): Promise<void> {
    if (partnerIds.length === 0) return;
    await this.pool.query(
      `INSERT INTO partner_offer_notifications (assignment_id, partner_id)
       SELECT $1, unnest($2::uuid[])
       ON CONFLICT (assignment_id, partner_id) DO NOTHING`,
      [assignmentId, partnerIds],
    );
  }
}

function mapTokenRow(row: Record<string, unknown>): PartnerPushTokenRecord {
  return {
    id: String(row.id),
    partnerId: String(row.partner_id),
    pushToken: String(row.push_token),
    platform: String(row.platform) as PushPlatform,
    deviceId: row.device_id ? String(row.device_id) : null,
    isActive: Boolean(row.is_active),
    lastSeenAt: new Date(String(row.last_seen_at)),
  };
}
