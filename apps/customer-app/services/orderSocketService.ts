import { io, type Socket } from 'socket.io-client';
import { getCustomerApiUrl } from '../utils/apiConfig';
import { loadAuthSession } from './sessionStorage';

export interface OrderStatusUpdatedPayload {
  orderId: string;
  status: string;
  restaurantId?: string;
}

export interface RiderAssignedPayload {
  orderId: string;
  riderId?: string;
  rider?: {
    id?: string;
    name?: string;
    phone?: string;
    vehicleNumber?: string;
    rating?: number;
  };
  deliveryPartner?: {
    id?: string;
    name?: string;
    phone?: string;
    vehicleNumber?: string;
    rating?: number;
  };
}

export interface RiderLocationUpdatePayload {
  orderId: string;
  riderId?: string;
  lat: number;
  lng: number;
  etaMinutes?: number;
  updatedAt?: string;
}

export type OrderSocketConnectionState =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'ERROR';

export interface CustomerOrderSocketCallbacks {
  onOrderStatusUpdated?: (payload: OrderStatusUpdatedPayload) => void;
  onRiderAssigned?: (payload: RiderAssignedPayload) => void;
  onRiderLocationUpdate?: (payload: RiderLocationUpdatePayload) => void;
  onConnectionChange?: (state: OrderSocketConnectionState) => void;
  onError?: (message: string) => void;
}

export interface SocketLike {
  on: (event: string, listener: (...args: any[]) => void) => unknown;
  off: (event: string, listener?: (...args: any[]) => void) => unknown;
  emit: (event: string, ...args: any[]) => unknown;
  disconnect: () => unknown;
  connected?: boolean;
}

export type SocketFactory = (
  url: string,
  options: Record<string, unknown>,
) => SocketLike;

export function getOrderSocketBaseUrl(overrideUrl?: string): string {
  const apiUrl = getCustomerApiUrl(overrideUrl);
  if (!apiUrl) return '';
  return apiUrl.replace(/\/api\/?$/i, '');
}

const defaultSocketFactory: SocketFactory = (url, options): Socket => {
  return io(url, options);
};

export interface CustomerOrderSocketSubscription {
  unsubscribe: () => void;
}

/**
 * Connects to the Zisti cloud Socket.IO server and joins the authenticated
 * customer's room (`customer_${userId}`) via `join_customer`.
 *
 * Confirmed backend events:
 * - emit: `join_customer` with `userId`
 * - listen: `order_status_updated` ({ orderId, status, restaurantId })
 * - listen: `rider_assigned`
 * - listen: `rider_location_update` ({ orderId, riderId, lat, lng, etaMinutes, updatedAt })
 */
export function subscribeToCustomerOrderEvents(
  userId: string,
  callbacks: CustomerOrderSocketCallbacks,
  options?: {
    overrideBaseUrl?: string;
    accessToken?: string | null;
    socketFactory?: SocketFactory;
  },
): CustomerOrderSocketSubscription {
  const trimmedUserId = (userId || '').trim();
  const baseUrl = getOrderSocketBaseUrl(options?.overrideBaseUrl);

  if (!baseUrl || !trimmedUserId) {
    callbacks.onConnectionChange?.('DISCONNECTED');
    return { unsubscribe: () => {} };
  }

  let active = true;
  let socket: SocketLike | null = null;
  let lastStatusKey = '';
  let lastRiderKey = '';
  let lastLocationKey = '';

  const factory = options?.socketFactory ?? defaultSocketFactory;

  const handleConnect = () => {
    if (!active || !socket) return;
    socket.emit('join_customer', trimmedUserId);
    callbacks.onConnectionChange?.('CONNECTED');
  };

  const handleDisconnect = () => {
    if (!active) return;
    callbacks.onConnectionChange?.('DISCONNECTED');
  };

  const handleConnectError = (err: unknown) => {
    if (!active) return;
    callbacks.onConnectionChange?.('ERROR');
    const msg =
      err instanceof Error ? err.message : 'Unable to connect to live order updates.';
    callbacks.onError?.(msg);
  };

  const handleOrderStatusUpdated = (payload: OrderStatusUpdatedPayload) => {
    if (!active || !payload || !payload.orderId || !payload.status) return;
    const dedupKey = `${payload.orderId}:${String(payload.status).toUpperCase()}`;
    if (dedupKey === lastStatusKey) return;
    lastStatusKey = dedupKey;
    callbacks.onOrderStatusUpdated?.(payload);
  };

  const handleRiderAssigned = (payload: RiderAssignedPayload) => {
    if (!active || !payload || !payload.orderId) return;
    const riderId = payload.riderId || payload.rider?.id || payload.deliveryPartner?.id || '';
    const riderName = payload.rider?.name || payload.deliveryPartner?.name || '';
    const dedupKey = `${payload.orderId}:${riderId}:${riderName}`;
    if (dedupKey === lastRiderKey) return;
    lastRiderKey = dedupKey;
    callbacks.onRiderAssigned?.(payload);
  };

  const handleRiderLocationUpdate = (payload: RiderLocationUpdatePayload) => {
    if (!active || !payload || !payload.orderId) return;
    if (
      typeof payload.lat !== 'number' ||
      typeof payload.lng !== 'number' ||
      !Number.isFinite(payload.lat) ||
      !Number.isFinite(payload.lng) ||
      payload.lat < -90 ||
      payload.lat > 90 ||
      payload.lng < -180 ||
      payload.lng > 180 ||
      (payload.lat === 0 && payload.lng === 0)
    ) {
      return;
    }
    const dedupKey = `${payload.orderId}:${payload.riderId || ''}:${payload.lat.toFixed(6)}:${payload.lng.toFixed(6)}:${payload.updatedAt || ''}`;
    if (dedupKey === lastLocationKey) return;
    lastLocationKey = dedupKey;
    callbacks.onRiderLocationUpdate?.(payload);
  };

  const start = async () => {
    let token = options?.accessToken ?? null;
    if (token === null) {
      try {
        const session = await loadAuthSession();
        token = session?.accessToken ?? null;
      } catch {
        token = null;
      }
    }

    if (!active) return;

    callbacks.onConnectionChange?.('CONNECTING');
    socket = factory(baseUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
      ...(token ? { auth: { token }, extraHeaders: { Authorization: `Bearer ${token}` } } : {}),
    });

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('order_status_updated', handleOrderStatusUpdated);
    socket.on('rider_assigned', handleRiderAssigned);
    socket.on('rider_location_update', handleRiderLocationUpdate);

    if (socket.connected) {
      handleConnect();
    }
  };

  void start();

  return {
    unsubscribe: () => {
      active = false;
      if (socket) {
        socket.off('connect', handleConnect);
        socket.off('disconnect', handleDisconnect);
        socket.off('connect_error', handleConnectError);
        socket.off('order_status_updated', handleOrderStatusUpdated);
        socket.off('rider_assigned', handleRiderAssigned);
        socket.off('rider_location_update', handleRiderLocationUpdate);
        socket.disconnect();
        socket = null;
      }
      callbacks.onConnectionChange?.('DISCONNECTED');
    },
  };
}
