import type {
  Coordinates,
  DeliveryLiveLocation,
  Order,
  OrderStatus,
  OrderTimelineStep,
} from '@zisti/shared';

export const ORDER_PROGRESS_STEPS: ReadonlyArray<{
  status: OrderStatus;
  title: string;
}> = [
  { status: 'ORDER_PLACED', title: 'Order Placed' },
  { status: 'ORDER_CONFIRMED', title: 'Order Confirmed' },
  { status: 'PREPARING', title: 'Preparing Food' },
  { status: 'READY_FOR_PICKUP', title: 'Ready for Pickup' },
  { status: 'PICKED_UP', title: 'Picked Up' },
  { status: 'OUT_FOR_DELIVERY', title: 'Out for Delivery' },
  { status: 'DELIVERED', title: 'Delivered' },
];

export const TERMINAL_ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  'DELIVERED',
  'REJECTED',
  'CANCELLED',
  'FAILED',
];

export const FAILURE_TERMINAL_STATUSES: ReadonlyArray<OrderStatus> = [
  'REJECTED',
  'CANCELLED',
  'FAILED',
];

const ACTIVE_STEP_INDEX: Partial<Record<OrderStatus, number>> = {
  ORDER_PLACED: 0,
  ORDER_CONFIRMED: 1,
  PREPARING: 2,
  READY_FOR_PICKUP: 3,
  PICKED_UP: 4,
  OUT_FOR_DELIVERY: 5,
  DELIVERED: 6,
};

const OTP_ELIGIBLE_STAGES: ReadonlyArray<OrderStatus> = [
  'READY_FOR_PICKUP',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
];

const CANCELLABLE_STAGES: ReadonlyArray<OrderStatus> = [
  'ORDER_PLACED',
  'ORDER_CONFIRMED',
];

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return TERMINAL_ORDER_STATUSES.includes(status);
}

export function isFailureTerminalStatus(status: OrderStatus): boolean {
  return FAILURE_TERMINAL_STATUSES.includes(status);
}

/**
 * Enforces valid forward-only status progression and terminal transitions.
 * Prevents impossible transitions (e.g., out of DELIVERED/CANCELLED/REJECTED/FAILED or backwards).
 */
export function isValidOrderTransition(fromStatus: OrderStatus, toStatus: OrderStatus): boolean {
  if (fromStatus === toStatus) return false;
  if (isTerminalOrderStatus(fromStatus)) return false;

  if (toStatus === 'FAILED') return true;
  if (toStatus === 'CANCELLED') {
    return CANCELLABLE_STAGES.includes(fromStatus);
  }
  if (toStatus === 'REJECTED') {
    const fromIdx = ACTIVE_STEP_INDEX[fromStatus];
    return fromIdx !== undefined && fromIdx <= 2; // Up to PREPARING before pickup
  }

  const fromIdx = ACTIVE_STEP_INDEX[fromStatus];
  const toIdx = ACTIVE_STEP_INDEX[toStatus];
  if (fromIdx === undefined || toIdx === undefined) return false;

  return toIdx > fromIdx;
}

export function getOrderStatusHeroText(order: Pick<Order, 'status' | 'estimatedDeliveryTime'>): {
  headline: string;
  subtext: string;
  tone: 'active' | 'success' | 'danger';
} {
  switch (order.status) {
    case 'ORDER_PLACED':
      return {
        headline: 'Order Placed',
        subtext: 'Waiting for restaurant confirmation',
        tone: 'active',
      };
    case 'ORDER_CONFIRMED':
      return {
        headline: 'Order Confirmed',
        subtext: order.estimatedDeliveryTime || 'Restaurant has accepted your order',
        tone: 'active',
      };
    case 'PREPARING':
      return {
        headline: 'Preparing Your Food',
        subtext: order.estimatedDeliveryTime || 'Freshly cooking your order',
        tone: 'active',
      };
    case 'READY_FOR_PICKUP':
      return {
        headline: 'Ready for Pickup',
        subtext: 'Waiting for delivery partner to collect your order',
        tone: 'active',
      };
    case 'PICKED_UP':
      return {
        headline: 'Order Picked Up',
        subtext: order.estimatedDeliveryTime || 'Delivery partner is heading your way',
        tone: 'active',
      };
    case 'OUT_FOR_DELIVERY':
      return {
        headline: 'Out for Delivery',
        subtext: order.estimatedDeliveryTime || 'Arriving shortly',
        tone: 'active',
      };
    case 'DELIVERED':
      return {
        headline: 'Order Delivered!',
        subtext: 'Enjoy your meal from Zisti',
        tone: 'success',
      };
    case 'REJECTED':
      return {
        headline: 'Order Rejected',
        subtext: 'The restaurant could not accept this order.',
        tone: 'danger',
      };
    case 'CANCELLED':
      return {
        headline: 'Order Cancelled',
        subtext: 'This order was cancelled.',
        tone: 'danger',
      };
    case 'FAILED':
      return {
        headline: 'Order Failed',
        subtext: 'Something went wrong with this order.',
        tone: 'danger',
      };
  }
}

export interface TimelineEvaluation {
  steps: OrderTimelineStep[];
  terminalOutcome: {
    status: OrderStatus;
    title: string;
    description: string;
    time?: string;
  } | null;
}

export function getOrderTimelineState(params: {
  currentStatus: OrderStatus;
  statusTimestamps?: Partial<Record<OrderStatus, string>>;
  placedAt?: string;
  estimatedDeliveryTime?: string;
  cancellationReason?: string;
}): TimelineEvaluation {
  const {
    currentStatus,
    statusTimestamps,
    placedAt,
    estimatedDeliveryTime,
    cancellationReason,
  } = params;

  if (isFailureTerminalStatus(currentStatus)) {
    const labelMap: Record<'REJECTED' | 'CANCELLED' | 'FAILED', string> = {
      REJECTED: 'Order Rejected by Restaurant',
      CANCELLED: 'Order Cancelled',
      FAILED: 'Order Failed',
    };
    const descMap: Record<'REJECTED' | 'CANCELLED' | 'FAILED', string> = {
      REJECTED: cancellationReason || 'The restaurant was unable to fulfill this order.',
      CANCELLED: cancellationReason || 'This order has been cancelled.',
      FAILED: cancellationReason || 'This order could not be completed.',
    };
    const key = currentStatus as 'REJECTED' | 'CANCELLED' | 'FAILED';

    return {
      steps: ORDER_PROGRESS_STEPS.map((step) => ({
        status: step.status,
        title: step.title,
        time:
          statusTimestamps?.[step.status] ||
          (step.status === 'ORDER_PLACED' ? placedAt : undefined),
        completed: Boolean(statusTimestamps?.[step.status] || step.status === 'ORDER_PLACED'),
        active: false,
      })),
      terminalOutcome: {
        status: currentStatus,
        title: labelMap[key],
        description: descMap[key],
        time: statusTimestamps?.[currentStatus],
      },
    };
  }

  const currentIdx = ACTIVE_STEP_INDEX[currentStatus] ?? 0;

  return {
    steps: ORDER_PROGRESS_STEPS.map((step, idx) => {
      const completed =
        currentStatus === 'DELIVERED' ? idx <= currentIdx : idx < currentIdx;
      const active = currentStatus !== 'DELIVERED' && idx === currentIdx;

      let time = statusTimestamps?.[step.status];
      if (!time && step.status === 'ORDER_PLACED' && placedAt) {
        time = placedAt;
      }
      if (!time && step.status === 'DELIVERED' && estimatedDeliveryTime) {
        time = estimatedDeliveryTime;
      }

      return {
        status: step.status,
        title: step.title,
        time,
        completed,
        active,
      };
    }),
    terminalOutcome: null,
  };
}

export type DeliveryOtpVisibility =
  | { visible: true; otp: string }
  | { visible: false; state: 'PENDING_STAGE' | 'UNAVAILABLE' | 'EXPIRED' | 'TERMINAL'; message?: string };

/**
 * Displays backend-issued delivery OTP only during eligible handoff stages,
 * never generating client-side OTPs and safely handling missing or expired OTPs.
 */
export function getDeliveryOtpVisibility(
  order: Pick<Order, 'status' | 'otp' | 'otpExpiresAt'> | null | undefined,
  nowMs: number = Date.now()
): DeliveryOtpVisibility {
  if (!order) {
    return { visible: false, state: 'UNAVAILABLE', message: 'Order details unavailable.' };
  }

  if (isTerminalOrderStatus(order.status)) {
    return { visible: false, state: 'TERMINAL' };
  }

  if (!OTP_ELIGIBLE_STAGES.includes(order.status)) {
    return {
      visible: false,
      state: 'PENDING_STAGE',
      message: 'Your delivery OTP will appear once your order is ready for pickup.',
    };
  }

  const trimmedOtp = typeof order.otp === 'string' ? order.otp.trim() : '';
  if (!trimmedOtp) {
    return {
      visible: false,
      state: 'UNAVAILABLE',
      message: 'Waiting for backend-issued delivery verification OTP.',
    };
  }

  if (order.otpExpiresAt) {
    const exp = Date.parse(order.otpExpiresAt);
    if (Number.isNaN(exp) || exp <= nowMs) {
      return {
        visible: false,
        state: 'EXPIRED',
        message: 'Delivery OTP has expired. Refresh order status or contact support.',
      };
    }
  }

  return { visible: true, otp: trimmedOtp };
}

export function getOrderCancellationEligibility(
  order: Pick<Order, 'status'> | null | undefined
): { allowed: boolean; reason?: string } {
  if (!order) {
    return { allowed: false, reason: 'Order not loaded.' };
  }
  if (CANCELLABLE_STAGES.includes(order.status)) {
    return { allowed: true };
  }
  if (order.status === 'DELIVERED') {
    return { allowed: false, reason: 'Delivered orders cannot be cancelled.' };
  }
  if (isFailureTerminalStatus(order.status)) {
    return { allowed: false, reason: 'This order is already closed.' };
  }
  return {
    allowed: false,
    reason:
      'Cancellation is no longer available because the restaurant has started preparing your order.',
  };
}

function isFiniteCoord(coord?: Coordinates | null): coord is Coordinates {
  return Boolean(
    coord &&
      typeof coord.latitude === 'number' &&
      typeof coord.longitude === 'number' &&
      Number.isFinite(coord.latitude) &&
      Number.isFinite(coord.longitude) &&
      (coord.latitude !== 0 || coord.longitude !== 0)
  );
}

const LIVE_TRACKABLE_STAGES: ReadonlyArray<OrderStatus> = [
  'ORDER_CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
];

/**
 * Returns true only when genuine live (or __DEV__-simulated) rider coordinates exist
 * for the tracked order during an active assigned stage, never treating static
 * or zero coordinates as live GPS.
 */
export function hasGenuineLiveLocation(
  order: Order | null | undefined,
  liveLocation?: DeliveryLiveLocation | null
): boolean {
  if (!order) return false;
  if (!LIVE_TRACKABLE_STAGES.includes(order.status)) {
    return false;
  }
  if (!liveLocation) return false;
  if (liveLocation.orderId && liveLocation.orderId !== order.id) {
    return false;
  }
  if (liveLocation.isSimulated && !__DEV__) {
    return false;
  }
  if (liveLocation.availability === 'UNAVAILABLE') {
    return false;
  }
  return isFiniteCoord({
    latitude: liveLocation.latitude,
    longitude: liveLocation.longitude,
  });
}
