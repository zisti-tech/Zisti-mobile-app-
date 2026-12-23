import type {
  DeliveryLiveLocation,
  DeliveryLocationAvailability,
} from '@zisti/shared';

export type RealtimeConnectionState =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'ERROR';

export type RealtimeTrackingErrorCode =
  | 'NOT_CONFIGURED'
  | 'UNAUTHORIZED'
  | 'CONNECTION_FAILED'
  | 'DISCONNECTED';

export interface RealtimeTrackingError {
  code: RealtimeTrackingErrorCode;
  message: string;
}

export interface RealtimeLocationCallbacks {
  onLocationUpdate: (location: DeliveryLiveLocation) => void;
  onConnectionChange?: (state: RealtimeConnectionState) => void;
  onError?: (error: RealtimeTrackingError) => void;
}

export interface RealtimeSubscription {
  unsubscribe: () => void;
}

/**
 * Backend-agnostic realtime tracking adapter interface.
 * Implement this interface when the Zisti cloud backend WebSocket / SSE / PubSub
 * transport is deployed, without coupling UI or store logic to a specific protocol.
 */
export interface RealtimeTrackingAdapter {
  subscribe(
    orderId: string,
    callbacks: RealtimeLocationCallbacks
  ): RealtimeSubscription;
}

let registeredAdapter: RealtimeTrackingAdapter | null = null;

export function registerRealtimeTrackingAdapter(
  adapter: RealtimeTrackingAdapter | null
): void {
  registeredAdapter = adapter;
}

export function getRealtimeTrackingEndpoint(): string {
  const override = (process.env.EXPO_PUBLIC_REALTIME_TRACKING_URL || '').trim();
  const raw = override || (process.env.EXPO_PUBLIC_API_URL || '').trim();
  if (!raw) return '';
  const isProd =
    typeof __DEV__ !== 'undefined'
      ? !__DEV__
      : process.env.NODE_ENV === 'production';
  if (
    isProd &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(raw)
  ) {
    return '';
  }
  return raw;
}

export const DEFAULT_STALE_LOCATION_THRESHOLD_MS = 60_000;

export function isValidGpsCoordinate(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    (lat !== 0 || lng !== 0)
  );
}

/**
 * Evaluates freshness and availability of a DeliveryLiveLocation payload.
 */
export function evaluateLocationFreshness(
  location: DeliveryLiveLocation | null | undefined,
  staleThresholdMs: number = DEFAULT_STALE_LOCATION_THRESHOLD_MS,
  nowMs: number = Date.now()
): DeliveryLocationAvailability {
  if (!location) return 'UNAVAILABLE';
  if (!isValidGpsCoordinate(location.latitude, location.longitude)) {
    return 'UNAVAILABLE';
  }
  if (location.isSimulated) {
    return __DEV__ ? 'SIMULATED_DEV' : 'UNAVAILABLE';
  }
  if (location.availability === 'UNAVAILABLE') {
    return 'UNAVAILABLE';
  }
  const updatedMs = Date.parse(location.updatedAt);
  if (Number.isNaN(updatedMs) || nowMs - updatedMs > staleThresholdMs) {
    return 'STALE';
  }
  return 'LIVE';
}

/**
 * Subscribes to live delivery partner location updates for an order.
 * Fails cleanly with NOT_CONFIGURED when no backend adapter/endpoint is present,
 * never inventing URLs or fabricating GPS coordinates.
 */
export function subscribeToOrderLocation(
  orderId: string,
  callbacks: RealtimeLocationCallbacks,
  adapterOverride?: RealtimeTrackingAdapter
): RealtimeSubscription {
  const adapter = adapterOverride ?? registeredAdapter;

  if (!adapter) {
    callbacks.onConnectionChange?.('DISCONNECTED');
    callbacks.onError?.({
      code: 'NOT_CONFIGURED',
      message: 'Real-time delivery GPS service is not configured yet.',
    });
    return { unsubscribe: () => {} };
  }

  let active = true;
  callbacks.onConnectionChange?.('CONNECTING');

  const sub = adapter.subscribe(orderId, {
    onLocationUpdate: (location) => {
      if (!active) return;
      const availability = evaluateLocationFreshness(location);
      if (availability === 'UNAVAILABLE') return;
      callbacks.onLocationUpdate({
        ...location,
        availability,
      });
    },
    onConnectionChange: (state) => {
      if (!active) return;
      callbacks.onConnectionChange?.(state);
    },
    onError: (err) => {
      if (!active) return;
      callbacks.onError?.(err);
    },
  });

  return {
    unsubscribe: () => {
      if (!active) return;
      active = false;
      sub.unsubscribe();
      callbacks.onConnectionChange?.('DISCONNECTED');
    },
  };
}
