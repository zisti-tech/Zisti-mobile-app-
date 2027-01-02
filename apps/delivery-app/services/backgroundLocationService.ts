import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import {
  deliveryDispatchService,
  getDeliveryDispatchApiBaseUrl,
} from './deliveryDispatchService';
import { useDeliveryStore } from '../store/deliveryStore';
import { usePartnerAuthStore } from '../store/partnerAuthStore';

export const BACKGROUND_LOCATION_TASK = 'ZISTI_DELIVERY_BACKGROUND_LOCATION';
export const BACKGROUND_GPS_MIN_INTERVAL_MS = 15_000;
export const BACKGROUND_GPS_DISTANCE_METERS = 25;

let lastUploadedAtMs = 0;
let isBackgroundUploadInFlight = false;

export function resetBackgroundLocationTrackingState(): void {
  lastUploadedAtMs = 0;
  isBackgroundUploadInFlight = false;
}

export function isValidGpsCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    (lat !== 0 || lng !== 0)
  );
}

export async function processBackgroundLocationLocations(
  locations: Array<{
    coords: { latitude: number; longitude: number; accuracy?: number | null };
    timestamp?: number;
  }>,
  nowMs: number = Date.now(),
  minIntervalMs: number = BACKGROUND_GPS_MIN_INTERVAL_MS,
): Promise<{ uploaded: boolean; reason?: string }> {
  const activeDelivery = useDeliveryStore.getState().activeDelivery;
  const { accessToken, isAuthenticated } = usePartnerAuthStore.getState();

  if (!activeDelivery || !isAuthenticated || !accessToken) {
    await stopBackgroundDeliveryTracking();
    return { uploaded: false, reason: 'NO_ACTIVE_DELIVERY_OR_UNAUTHENTICATED' };
  }

  if (!getDeliveryDispatchApiBaseUrl()) {
    return { uploaded: false, reason: 'BACKEND_UNAVAILABLE' };
  }

  if (isBackgroundUploadInFlight) {
    return { uploaded: false, reason: 'IN_FLIGHT' };
  }

  if (lastUploadedAtMs > 0 && nowMs - lastUploadedAtMs < minIntervalMs) {
    return { uploaded: false, reason: 'THROTTLED' };
  }

  const latest = locations[locations.length - 1];
  if (!latest) {
    return { uploaded: false, reason: 'EMPTY_LOCATIONS' };
  }

  const { latitude, longitude, accuracy } = latest.coords;
  if (!isValidGpsCoordinate(latitude, longitude)) {
    return { uploaded: false, reason: 'INVALID_COORDINATES' };
  }

  isBackgroundUploadInFlight = true;
  try {
    const res = await deliveryDispatchService.uploadLocation(
      accessToken,
      activeDelivery.orderId,
      {
        latitude,
        longitude,
        accuracyMeters: typeof accuracy === 'number' && accuracy >= 0 ? accuracy : undefined,
        recordedAt: new Date(latest.timestamp ?? nowMs).toISOString(),
      },
    );

    if (res.ok) {
      lastUploadedAtMs = nowMs;
      return { uploaded: true };
    }

    if (res.code === 'UNAUTHORIZED' || res.code === 'FORBIDDEN') {
      await stopBackgroundDeliveryTracking();
      return { uploaded: false, reason: 'SESSION_EXPIRED' };
    }

    return { uploaded: false, reason: res.code };
  } finally {
    isBackgroundUploadInFlight = false;
  }
}

// Define background task at module scope as required by expo-task-manager
if (!TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
    if (error) {
      return;
    }
    const payload = data as
      | {
          locations?: Array<{
            coords: { latitude: number; longitude: number; accuracy?: number | null };
            timestamp?: number;
          }>;
        }
      | undefined;
    if (!payload?.locations || payload.locations.length === 0) {
      return;
    }
    await processBackgroundLocationLocations(payload.locations);
  });
}

export async function startBackgroundDeliveryTracking(): Promise<{
  ok: boolean;
  reason?:
    | 'NO_ACTIVE_DELIVERY'
    | 'SERVICES_DISABLED'
    | 'FOREGROUND_DENIED'
    | 'BACKGROUND_DENIED'
    | 'START_FAILED';
}> {
  const activeDelivery = useDeliveryStore.getState().activeDelivery;
  const { isAuthenticated, accessToken } = usePartnerAuthStore.getState();
  if (!activeDelivery || !isAuthenticated || !accessToken) {
    return { ok: false, reason: 'NO_ACTIVE_DELIVERY' };
  }

  try {
    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      return { ok: false, reason: 'SERVICES_DISABLED' };
    }

    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      return { ok: false, reason: 'FOREGROUND_DENIED' };
    }

    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') {
      return { ok: false, reason: 'BACKGROUND_DENIED' };
    }

    const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK,
    );
    if (alreadyStarted) {
      return { ok: true };
    }

    await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: BACKGROUND_GPS_MIN_INTERVAL_MS,
      distanceInterval: BACKGROUND_GPS_DISTANCE_METERS,
      deferredUpdatesInterval: 30_000,
      pausesUpdatesAutomatically: false,
      foregroundService: {
        notificationTitle: 'Zisti Active Delivery',
        notificationBody: 'Sharing route location while your delivery is active.',
        notificationColor: '#E23744',
      },
    });
    return { ok: true };
  } catch {
    return { ok: false, reason: 'START_FAILED' };
  }
}

export async function stopBackgroundDeliveryTracking(): Promise<void> {
  lastUploadedAtMs = 0;
  try {
    const started = await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK,
    );
    if (started) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
  } catch {
    // Ignore cleanup errors if permissions were revoked or native module is unavailable
  }
}
