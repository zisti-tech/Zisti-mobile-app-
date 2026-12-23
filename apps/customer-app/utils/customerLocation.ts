import type { Coordinates } from '@zisti/shared';
import { isValidGpsCoordinate } from '../services/realtimeTrackingService';

export type CustomerLocationPermissionState =
  | 'IDLE'
  | 'REQUESTING'
  | 'GRANTED'
  | 'DENIED'
  | 'UNAVAILABLE'
  | 'ERROR';

export interface CustomerDeviceLocationState {
  coords: Coordinates | null;
  accuracy: number | null;
  updatedAt: string | null;
  permissionState: CustomerLocationPermissionState;
  errorMessage: string | null;
}

export interface ExpoLocationLike {
  hasServicesEnabledAsync: () => Promise<boolean>;
  requestForegroundPermissionsAsync: () => Promise<{ status: string }>;
  getCurrentPositionAsync: (options?: {
    accuracy?: number;
  }) => Promise<{
    coords: { latitude: number; longitude: number; accuracy?: number | null };
    timestamp?: number;
  }>;
  watchPositionAsync: (
    options: { accuracy?: number; timeInterval?: number; distanceInterval?: number },
    callback: (loc: {
      coords: { latitude: number; longitude: number; accuracy?: number | null };
      timestamp?: number;
    }) => void
  ) => Promise<{ remove: () => void }>;
  Accuracy?: {
    Balanced?: number;
  };
}

export function createInitialCustomerLocationState(): CustomerDeviceLocationState {
  return {
    coords: null,
    accuracy: null,
    updatedAt: null,
    permissionState: 'IDLE',
    errorMessage: null,
  };
}

/**
 * Starts foreground-only customer GPS tracking and returns an async cleanup handle.
 * Never requests background location or transmits coordinates to a backend.
 */
export async function startCustomerForegroundLocation(
  locationApi: ExpoLocationLike,
  onStateChange: (state: CustomerDeviceLocationState) => void
): Promise<{ remove: () => void }> {
  let active = true;
  let watchSub: { remove: () => void } | null = null;

  const emit = (next: CustomerDeviceLocationState) => {
    if (active) onStateChange(next);
  };

  emit({
    coords: null,
    accuracy: null,
    updatedAt: null,
    permissionState: 'REQUESTING',
    errorMessage: null,
  });

  try {
    const servicesEnabled = await locationApi.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      emit({
        coords: null,
        accuracy: null,
        updatedAt: null,
        permissionState: 'UNAVAILABLE',
        errorMessage: 'Device GPS / Location Services are turned off.',
      });
      return {
        remove: () => {
          active = false;
        },
      };
    }

    const perm = await locationApi.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      emit({
        coords: null,
        accuracy: null,
        updatedAt: null,
        permissionState: 'DENIED',
        errorMessage:
          'Location permission is needed to show your current position on the delivery map.',
      });
      return {
        remove: () => {
          active = false;
        },
      };
    }

    const accuracyLevel = locationApi.Accuracy?.Balanced ?? 3;

    const current = await locationApi.getCurrentPositionAsync({
      accuracy: accuracyLevel,
    });

    if (
      isValidGpsCoordinate(current.coords.latitude, current.coords.longitude)
    ) {
      emit({
        coords: {
          latitude: current.coords.latitude,
          longitude: current.coords.longitude,
        },
        accuracy:
          typeof current.coords.accuracy === 'number' ? current.coords.accuracy : null,
        updatedAt: new Date(current.timestamp ?? Date.now()).toISOString(),
        permissionState: 'GRANTED',
        errorMessage: null,
      });
    } else {
      emit({
        coords: null,
        accuracy: null,
        updatedAt: null,
        permissionState: 'UNAVAILABLE',
        errorMessage: 'Unable to determine valid device GPS coordinates.',
      });
    }

    watchSub = await locationApi.watchPositionAsync(
      {
        accuracy: accuracyLevel,
        timeInterval: 10_000,
        distanceInterval: 15,
      },
      (loc) => {
        if (!active) return;
        if (!isValidGpsCoordinate(loc.coords.latitude, loc.coords.longitude)) return;
        emit({
          coords: {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          },
          accuracy:
            typeof loc.coords.accuracy === 'number' ? loc.coords.accuracy : null,
          updatedAt: new Date(loc.timestamp ?? Date.now()).toISOString(),
          permissionState: 'GRANTED',
          errorMessage: null,
        });
      }
    );
  } catch (err) {
    emit({
      coords: null,
      accuracy: null,
      updatedAt: null,
      permissionState: 'ERROR',
      errorMessage:
        err instanceof Error ? err.message : 'Unable to access device GPS.',
    });
  }

  return {
    remove: () => {
      active = false;
      if (watchSub) {
        watchSub.remove();
        watchSub = null;
      }
    },
  };
}

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

/**
 * Computes a bounding map region from genuine coordinates only.
 * Returns null when no valid coordinates are available.
 */
export function computeMapRegionForMarkers(
  candidates: Array<Coordinates | null | undefined>
): MapRegion | null {
  const valid = candidates.filter((c): c is Coordinates =>
    Boolean(c && isValidGpsCoordinate(c.latitude, c.longitude))
  );

  if (valid.length === 0) return null;

  if (valid.length === 1) {
    return {
      latitude: valid[0].latitude,
      longitude: valid[0].longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  }

  let minLat = valid[0].latitude;
  let maxLat = valid[0].latitude;
  let minLng = valid[0].longitude;
  let maxLng = valid[0].longitude;

  for (const pt of valid) {
    if (pt.latitude < minLat) minLat = pt.latitude;
    if (pt.latitude > maxLat) maxLat = pt.latitude;
    if (pt.longitude < minLng) minLng = pt.longitude;
    if (pt.longitude > maxLng) maxLng = pt.longitude;
  }

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.5, 0.012),
    longitudeDelta: Math.max((maxLng - minLng) * 1.5, 0.012),
  };
}
