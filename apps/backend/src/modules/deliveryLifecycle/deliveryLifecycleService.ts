import type {
  DeliveryLifecycleRepository,
  LifecycleAssignmentRecord,
} from '../../repositories/deliveryLifecycleRepository';
import type { AssignmentStatus } from '../../repositories/partnerDispatchRepository';
import { AppError } from '../../types/errors';
import { verifyOtpHash } from '../../utils/partnerCrypto';

export const DELIVERY_OTP_MAX_ATTEMPTS = 5;
export const DELIVERY_OTP_RATE_WINDOW_MS = 5 * 60 * 1000;
export const LOCATION_MIN_INTERVAL_MS = 5_000;
export const LOCATION_MAX_STALE_MS = 5 * 60 * 1000;

const STAGE_ALIAS_MAP: Record<string, AssignmentStatus> = {
  ACCEPTED: 'EN_ROUTE_PICKUP',
  EN_ROUTE_PICKUP: 'EN_ROUTE_PICKUP',
  ARRIVED_AT_PICKUP: 'AT_RESTAURANT',
  AT_RESTAURANT: 'AT_RESTAURANT',
  PICKED_UP: 'PICKED_UP',
  EN_ROUTE_DROP: 'EN_ROUTE_DROP',
  ARRIVED_AT_DROPOFF: 'ARRIVED',
  ARRIVED: 'ARRIVED',
  DELIVERED: 'DELIVERED',
};

const VALID_NEXT_STAGES: Record<AssignmentStatus, readonly AssignmentStatus[]> = {
  OFFERED: [],
  EN_ROUTE_PICKUP: ['AT_RESTAURANT'],
  AT_RESTAURANT: ['PICKED_UP'],
  PICKED_UP: ['EN_ROUTE_DROP', 'ARRIVED'],
  EN_ROUTE_DROP: ['ARRIVED'],
  ARRIVED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

function assertAssignedPartner(
  assignment: LifecycleAssignmentRecord | null,
  partnerId: string,
): asserts assignment is LifecycleAssignmentRecord {
  if (!assignment) {
    throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Delivery assignment not found.');
  }
  if (!assignment.partnerId || assignment.partnerId !== partnerId) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'You are not assigned to this delivery.',
    );
  }
}

export class DeliveryLifecycleService {
  constructor(
    private readonly repo: DeliveryLifecycleRepository,
    private readonly nowProvider: () => number = () => Date.now(),
    private readonly locationMinIntervalMs: number = LOCATION_MIN_INTERVAL_MS,
  ) {}

  async advanceStage(params: {
    assignmentId: string;
    partnerId: string;
    requestedStage: string;
  }) {
    const targetStatus = STAGE_ALIAS_MAP[params.requestedStage.trim().toUpperCase()];
    if (!targetStatus) {
      throw new AppError(400, 'INVALID_STAGE', 'Unsupported delivery stage.');
    }

    const assignment = await this.repo.getAssignment(params.assignmentId);
    assertAssignedPartner(assignment, params.partnerId);

    const allowedNext = VALID_NEXT_STAGES[assignment.status] ?? [];
    if (!allowedNext.includes(targetStatus)) {
      throw new AppError(
        409,
        'INVALID_STAGE_TRANSITION',
        `Cannot transition delivery from ${assignment.status} to ${targetStatus}.`,
      );
    }

    if (targetStatus === 'DELIVERED' && !assignment.otpVerifiedAt) {
      throw new AppError(
        409,
        'OTP_VERIFICATION_REQUIRED',
        'Customer delivery OTP must be verified before marking delivered.',
      );
    }

    const now = new Date(this.nowProvider());
    const updated = await this.repo.updateStageWithEvent({
      assignmentId: assignment.id,
      partnerId: params.partnerId,
      nextStatus: targetStatus,
      eventType: `STAGE_${targetStatus}`,
      now,
    });

    return {
      assignmentId: updated.id,
      orderId: updated.externalOrderId,
      status: updated.status,
      updatedAt: now.toISOString(),
    };
  }

  async recordLocation(params: {
    assignmentId: string;
    partnerId: string;
    latitude: number;
    longitude: number;
    accuracyMeters?: number;
    recordedAt?: string;
  }) {
    if (
      !Number.isFinite(params.latitude) ||
      !Number.isFinite(params.longitude) ||
      params.latitude < -90 ||
      params.latitude > 90 ||
      params.longitude < -180 ||
      params.longitude > 180 ||
      (params.latitude === 0 && params.longitude === 0)
    ) {
      throw new AppError(400, 'INVALID_COORDINATES', 'Valid GPS coordinates are required.');
    }

    if (
      params.accuracyMeters !== undefined &&
      (!Number.isFinite(params.accuracyMeters) ||
        params.accuracyMeters < 0 ||
        params.accuracyMeters > 5000)
    ) {
      throw new AppError(400, 'INVALID_ACCURACY', 'GPS accuracy value is implausible.');
    }

    const assignment = await this.repo.getAssignment(params.assignmentId);
    assertAssignedPartner(assignment, params.partnerId);

    if (
      assignment.status === 'OFFERED' ||
      assignment.status === 'DELIVERED' ||
      assignment.status === 'CANCELLED'
    ) {
      throw new AppError(
        409,
        'ASSIGNMENT_NOT_ACTIVE',
        'Location updates are only accepted for active deliveries.',
      );
    }

    const nowMs = this.nowProvider();
    const recordedMs = params.recordedAt ? Date.parse(params.recordedAt) : nowMs;
    if (Number.isNaN(recordedMs)) {
      throw new AppError(400, 'INVALID_TIMESTAMP', 'Invalid location timestamp.');
    }
    if (recordedMs > nowMs + 30_000 || nowMs - recordedMs > LOCATION_MAX_STALE_MS) {
      throw new AppError(400, 'STALE_LOCATION', 'Location timestamp is stale or in the future.');
    }

    const latest = await this.repo.getLatestLocation(assignment.id);
    if (latest) {
      if (recordedMs <= latest.recordedAt.getTime()) {
        throw new AppError(
          409,
          'STALE_LOCATION',
          'Location timestamp is older than the latest recorded update.',
        );
      }
      if (recordedMs - latest.recordedAt.getTime() < this.locationMinIntervalMs) {
        return {
          accepted: false,
          throttled: true,
          recordedAt: latest.recordedAt.toISOString(),
        };
      }
    }

    const saved = await this.repo.insertLocationPoint({
      assignmentId: assignment.id,
      partnerId: params.partnerId,
      latitude: params.latitude,
      longitude: params.longitude,
      accuracyMeters: params.accuracyMeters ?? null,
      recordedAt: new Date(recordedMs),
    });

    return {
      accepted: true,
      throttled: false,
      recordedAt: saved.recordedAt.toISOString(),
    };
  }

  async getLatestLocation(params: {
    assignmentId: string;
    requesterId: string;
    requesterRole: 'PARTNER' | 'ADMIN';
  }) {
    const assignment = await this.repo.getAssignment(params.assignmentId);
    if (!assignment) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Delivery assignment not found.');
    }
    if (
      params.requesterRole !== 'ADMIN' &&
      assignment.partnerId !== params.requesterId
    ) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'You are not authorized to view this delivery location.',
      );
    }

    const latest = await this.repo.getLatestLocation(assignment.id);
    return {
      assignmentId: assignment.id,
      location: latest
        ? {
            latitude: latest.latitude,
            longitude: latest.longitude,
            accuracyMeters: latest.accuracyMeters,
            recordedAt: latest.recordedAt.toISOString(),
          }
        : null,
    };
  }

  async verifyDeliveryOtpAndComplete(params: {
    assignmentId: string;
    partnerId: string;
    otp: string;
  }) {
    const cleanOtp = params.otp.trim();
    if (!/^\d{4}$/.test(cleanOtp)) {
      throw new AppError(400, 'INVALID_OTP_FORMAT', 'Enter a valid 4-digit delivery OTP.');
    }

    const assignment = await this.repo.getAssignment(params.assignmentId);
    assertAssignedPartner(assignment, params.partnerId);

    if (assignment.status === 'DELIVERED' || assignment.otpVerifiedAt) {
      throw new AppError(
        409,
        'ALREADY_COMPLETED',
        'This delivery has already been completed.',
      );
    }
    if (assignment.status !== 'ARRIVED' && assignment.status !== 'EN_ROUTE_DROP') {
      throw new AppError(
        409,
        'INVALID_STAGE_TRANSITION',
        'Arrive at the customer drop-off location before verifying the delivery OTP.',
      );
    }
    if (!assignment.deliveryOtpHash) {
      throw new AppError(
        503,
        'OTP_NOT_PROVISIONED',
        'Customer delivery OTP has not been provisioned for this order.',
      );
    }

    const nowMs = this.nowProvider();
    if (
      assignment.deliveryOtpExpiresAt &&
      assignment.deliveryOtpExpiresAt.getTime() <= nowMs
    ) {
      throw new AppError(410, 'OTP_EXPIRED', 'Delivery OTP has expired.');
    }

    const recentAttempts = await this.repo.countRecentOtpAttempts(
      assignment.id,
      new Date(nowMs - DELIVERY_OTP_RATE_WINDOW_MS),
    );
    const failedAttempts = await this.repo.countFailedOtpAttempts(assignment.id);
    if (failedAttempts >= DELIVERY_OTP_MAX_ATTEMPTS || recentAttempts >= DELIVERY_OTP_MAX_ATTEMPTS) {
      throw new AppError(
        429,
        'MAX_ATTEMPTS_EXCEEDED',
        'Maximum delivery OTP attempts exceeded.',
      );
    }

    const matches = verifyOtpHash(cleanOtp, assignment.deliveryOtpHash);
    if (!matches) {
      await this.repo.recordOtpAttempt({
        assignmentId: assignment.id,
        partnerId: params.partnerId,
        succeeded: false,
        now: new Date(nowMs),
      });
      throw new AppError(401, 'INVALID_OTP', 'Invalid delivery OTP. Please verify with the customer.');
    }

    const delivered = await this.repo.markOtpVerifiedAndDeliver({
      assignmentId: assignment.id,
      partnerId: params.partnerId,
      now: new Date(nowMs),
    });

    return {
      verified: true,
      status: delivered.status,
      orderId: delivered.externalOrderId,
      payoutCredited: delivered.payoutAmount,
      completedAt: delivered.completedAt?.toISOString() ?? new Date(nowMs).toISOString(),
    };
  }
}
