import type { Pool } from 'pg';
import { calculateEarningForAssignment } from '../modules/partnerEarnings/earningCalculator';
import type { AssignmentStatus } from './partnerDispatchRepository';

export interface LifecycleAssignmentRecord {
  id: string;
  externalOrderId: string;
  partnerId: string | null;
  status: AssignmentStatus;
  payoutAmount: number;
  deliveryOtpHash: string | null;
  deliveryOtpExpiresAt: Date | null;
  otpVerifiedAt: Date | null;
  arrivedPickupAt: Date | null;
  pickedUpAt: Date | null;
  enRouteDropAt: Date | null;
  arrivedDropoffAt: Date | null;
  completedAt: Date | null;
  lastLocationRecordedAt: Date | null;
}

export interface RecordedLocationPoint {
  assignmentId: string;
  partnerId: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  recordedAt: Date;
}

export interface DeliveryLifecycleRepository {
  getAssignment(assignmentIdOrOrderId: string): Promise<LifecycleAssignmentRecord | null>;
  updateStageWithEvent(params: {
    assignmentId: string;
    partnerId: string;
    nextStatus: AssignmentStatus;
    eventType: string;
    now: Date;
  }): Promise<LifecycleAssignmentRecord>;

  getLatestLocation(assignmentId: string): Promise<RecordedLocationPoint | null>;
  insertLocationPoint(point: RecordedLocationPoint): Promise<RecordedLocationPoint>;

  countRecentOtpAttempts(assignmentId: string, since: Date): Promise<number>;
  countFailedOtpAttempts(assignmentId: string): Promise<number>;
  recordOtpAttempt(params: {
    assignmentId: string;
    partnerId: string;
    succeeded: boolean;
    now: Date;
  }): Promise<void>;
  markOtpVerifiedAndDeliver(params: {
    assignmentId: string;
    partnerId: string;
    now: Date;
  }): Promise<LifecycleAssignmentRecord>;
}

export class PgDeliveryLifecycleRepository implements DeliveryLifecycleRepository {
  constructor(private readonly pool: Pool) {}

  async getAssignment(assignmentIdOrOrderId: string): Promise<LifecycleAssignmentRecord | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      assignmentIdOrOrderId,
    );
    const res = await this.pool.query(
      isUuid
        ? `SELECT * FROM delivery_assignments WHERE id = $1 LIMIT 1`
        : `SELECT * FROM delivery_assignments WHERE external_order_id = $1 LIMIT 1`,
      [assignmentIdOrOrderId],
    );
    return res.rows[0] ? mapLifecycleRow(res.rows[0]) : null;
  }

  async updateStageWithEvent(params: {
    assignmentId: string;
    partnerId: string;
    nextStatus: AssignmentStatus;
    eventType: string;
    now: Date;
  }): Promise<LifecycleAssignmentRecord> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const res = await client.query(
        `UPDATE delivery_assignments
         SET status = $2::varchar,
             arrived_pickup_at = CASE WHEN $2::varchar = 'AT_RESTAURANT' THEN $3 ELSE arrived_pickup_at END,
             picked_up_at = CASE WHEN $2::varchar = 'PICKED_UP' THEN $3 ELSE picked_up_at END,
             en_route_drop_at = CASE WHEN $2::varchar = 'EN_ROUTE_DROP' THEN $3 ELSE en_route_drop_at END,
             arrived_dropoff_at = CASE WHEN $2::varchar = 'ARRIVED' THEN $3 ELSE arrived_dropoff_at END,
             completed_at = CASE WHEN $2::varchar = 'DELIVERED' THEN $3 ELSE completed_at END,
             updated_at = $3
         WHERE id = $1
         RETURNING *`,
        [params.assignmentId, params.nextStatus, params.now],
      );
      await client.query(
        `INSERT INTO delivery_events (assignment_id, actor_type, actor_id, event_type)
         VALUES ($1, 'PARTNER', $2, $3)`,
        [params.assignmentId, params.partnerId, params.eventType],
      );
      await client.query('COMMIT');
      return mapLifecycleRow(res.rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getLatestLocation(assignmentId: string): Promise<RecordedLocationPoint | null> {
    const res = await this.pool.query(
      `SELECT assignment_id, partner_id, latitude, longitude, accuracy_meters, recorded_at
       FROM delivery_location_history
       WHERE assignment_id = $1
       ORDER BY recorded_at DESC
       LIMIT 1`,
      [assignmentId],
    );
    const r = res.rows[0];
    return r
      ? {
          assignmentId: String(r.assignment_id),
          partnerId: String(r.partner_id),
          latitude: Number(r.latitude),
          longitude: Number(r.longitude),
          accuracyMeters:
            r.accuracy_meters !== null && r.accuracy_meters !== undefined
              ? Number(r.accuracy_meters)
              : null,
          recordedAt: new Date(String(r.recorded_at)),
        }
      : null;
  }

  async insertLocationPoint(point: RecordedLocationPoint): Promise<RecordedLocationPoint> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO delivery_location_history (assignment_id, partner_id, latitude, longitude, accuracy_meters, recorded_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          point.assignmentId,
          point.partnerId,
          point.latitude,
          point.longitude,
          point.accuracyMeters,
          point.recordedAt,
        ],
      );
      await client.query(
        `UPDATE delivery_assignments SET last_location_recorded_at = $2 WHERE id = $1`,
        [point.assignmentId, point.recordedAt],
      );
      await client.query('COMMIT');
      return point;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async countRecentOtpAttempts(assignmentId: string, since: Date): Promise<number> {
    const res = await this.pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM delivery_otp_attempts
       WHERE assignment_id = $1 AND attempted_at >= $2`,
      [assignmentId, since],
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  async countFailedOtpAttempts(assignmentId: string): Promise<number> {
    const res = await this.pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM delivery_otp_attempts
       WHERE assignment_id = $1 AND succeeded = FALSE`,
      [assignmentId],
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  async recordOtpAttempt(params: {
    assignmentId: string;
    partnerId: string;
    succeeded: boolean;
    now: Date;
  }): Promise<void> {
    await this.pool.query(
      `INSERT INTO delivery_otp_attempts (assignment_id, partner_id, succeeded, attempted_at)
       VALUES ($1, $2, $3, $4)`,
      [params.assignmentId, params.partnerId, params.succeeded, params.now],
    );
  }

  async markOtpVerifiedAndDeliver(params: {
    assignmentId: string;
    partnerId: string;
    now: Date;
  }): Promise<LifecycleAssignmentRecord> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO delivery_otp_attempts (assignment_id, partner_id, succeeded, attempted_at)
         VALUES ($1, $2, TRUE, $3)`,
        [params.assignmentId, params.partnerId, params.now],
      );
      const res = await client.query(
        `UPDATE delivery_assignments
         SET otp_verified_at = $3,
             status = 'DELIVERED',
             completed_at = $3,
             updated_at = $3
         WHERE id = $1
         RETURNING *`,
        [params.assignmentId, params.partnerId, params.now],
      );
      const delivered = mapLifecycleRow(res.rows[0]);
      const earning = calculateEarningForAssignment({
        status: delivered.status,
        payoutAmount: delivered.payoutAmount,
      });
      await client.query(
        `INSERT INTO partner_earnings (
           partner_id, assignment_id, base_pay, distance_pay, incentives,
           bonuses, adjustments, deductions, total_payable, earned_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (assignment_id) DO NOTHING`,
        [
          params.partnerId,
          params.assignmentId,
          earning.basePay,
          earning.distancePay,
          earning.incentives,
          earning.bonuses,
          earning.adjustments,
          earning.deductions,
          earning.totalPayable,
          params.now,
        ],
      );
      await client.query(
        `INSERT INTO delivery_events (assignment_id, actor_type, actor_id, event_type)
         VALUES ($1, 'PARTNER', $2, 'OTP_VERIFIED'), ($1, 'PARTNER', $2, 'DELIVERED')`,
        [params.assignmentId, params.partnerId],
      );
      await client.query('COMMIT');
      return delivered;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

function mapLifecycleRow(row: Record<string, unknown>): LifecycleAssignmentRecord {
  return {
    id: String(row.id),
    externalOrderId: String(row.external_order_id),
    partnerId: row.partner_id ? String(row.partner_id) : null,
    status: String(row.status) as AssignmentStatus,
    payoutAmount: Number(row.payout_amount),
    deliveryOtpHash: row.delivery_otp_hash ? String(row.delivery_otp_hash) : null,
    deliveryOtpExpiresAt: row.delivery_otp_expires_at
      ? new Date(String(row.delivery_otp_expires_at))
      : null,
    otpVerifiedAt: row.otp_verified_at ? new Date(String(row.otp_verified_at)) : null,
    arrivedPickupAt: row.arrived_pickup_at ? new Date(String(row.arrived_pickup_at)) : null,
    pickedUpAt: row.picked_up_at ? new Date(String(row.picked_up_at)) : null,
    enRouteDropAt: row.en_route_drop_at ? new Date(String(row.en_route_drop_at)) : null,
    arrivedDropoffAt: row.arrived_dropoff_at ? new Date(String(row.arrived_dropoff_at)) : null,
    completedAt: row.completed_at ? new Date(String(row.completed_at)) : null,
    lastLocationRecordedAt: row.last_location_recorded_at
      ? new Date(String(row.last_location_recorded_at))
      : null,
  };
}
