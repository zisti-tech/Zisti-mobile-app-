import type { DeliveryHistoryItem, DeliveryOffer } from '@zisti/shared';
import type { ActiveDeliveryTask, DeliveryTaskStatus } from '../store/deliveryStore';
import { getDeliveryApiUrl } from '../utils/apiConfig';

export type DispatchServiceResult<T = void> =
  | { ok: true; data: T }
  | {
      ok: false;
      code:
        | 'BACKEND_UNAVAILABLE'
        | 'UNAUTHORIZED'
        | 'FORBIDDEN'
        | 'OFFER_EXPIRED'
        | 'CONFLICT'
        | 'REJECTED';
      message: string;
    };

export interface CloudRiderOrderRecord {
  id: string;
  status?: string | null;
  riderId?: string | null;
  totalAmount?: number | null;
  deliveryFee?: number | null;
  address?: string | null;
  createdAt?: string | null;
  restaurant?: {
    id?: string;
    name?: string | null;
    address?: string | null;
    lat?: number | null;
    lng?: number | null;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  user?: {
    id?: string;
    name?: string | null;
    phone?: string | null;
  } | null;
}

export function getDeliveryDispatchApiBaseUrl(): string {
  return getDeliveryApiUrl(process.env.EXPO_PUBLIC_DELIVERY_API_URL);
}

export function mapCloudOrderToDeliveryOffer(
  raw: CloudRiderOrderRecord,
): DeliveryOffer {
  const restLat = raw.restaurant?.lat ?? raw.restaurant?.latitude;
  const restLng = raw.restaurant?.lng ?? raw.restaurant?.longitude;
  const payout = Number(raw.deliveryFee ?? 0);
  return {
    id: raw.id,
    orderId: raw.id,
    payout,
    basePay: payout,
    incentive: 0,
    pickupRestaurantName: raw.restaurant?.name?.trim() || 'Restaurant',
    pickupArea: raw.restaurant?.address?.trim() || '',
    pickupDistanceKm: 0,
    dropCustomerName: raw.user?.name?.trim() || 'Customer',
    dropArea: raw.address?.trim() || '',
    dropDistanceKm: 0,
    totalDistanceKm: 0,
    estimatedDurationMins: 0,
    expiresInSeconds: 0,
    orderItemsSummary: '',
    pickupCoordinates:
      typeof restLat === 'number' && typeof restLng === 'number'
        ? { latitude: restLat, longitude: restLng }
        : { latitude: 0, longitude: 0 },
    dropCoordinates: { latitude: 0, longitude: 0 },
  };
}

export function mapCloudStatusToTaskStatus(
  rawStatus?: string | null,
): DeliveryTaskStatus {
  const normalized = (rawStatus || '').trim().toUpperCase();
  switch (normalized) {
    case 'OUT_FOR_DELIVERY':
      return 'EN_ROUTE_DROP';
    case 'PICKED_UP':
      return 'PICKED_UP';
    case 'READY_FOR_PICKUP':
      return 'AT_RESTAURANT';
    default:
      return 'EN_ROUTE_PICKUP';
  }
}

export function mapCloudOrderToActiveDelivery(
  raw: CloudRiderOrderRecord,
): ActiveDeliveryTask {
  const restLat = raw.restaurant?.lat ?? raw.restaurant?.latitude;
  const restLng = raw.restaurant?.lng ?? raw.restaurant?.longitude;
  return {
    orderId: raw.id,
    customerName: raw.user?.name?.trim() || 'Customer',
    customerPhone: raw.user?.phone?.trim() || undefined,
    pickupRestaurant: raw.restaurant?.name?.trim() || 'Restaurant',
    pickupAddress: raw.restaurant?.address?.trim() || '',
    dropAddress: raw.address?.trim() || '',
    ...(typeof restLat === 'number' && typeof restLng === 'number'
      ? { pickupCoords: { latitude: restLat, longitude: restLng } }
      : {}),
    payout: Number(raw.deliveryFee ?? 0),
    status: mapCloudStatusToTaskStatus(raw.status),
  };
}

function isTerminalOrderStatus(rawStatus?: string | null): boolean {
  const s = (rawStatus || '').trim().toUpperCase();
  return (
    s === 'DELIVERED' ||
    s === 'COMPLETED' ||
    s === 'CANCELLED' ||
    s === 'REJECTED' ||
    s === 'EXPIRED' ||
    s === 'FAILED'
  );
}

async function requestDispatchApi<T>(
  path: string,
  options: {
    method: 'GET' | 'PUT' | 'PATCH' | 'POST';
    accessToken: string | null;
    body?: Record<string, unknown>;
  },
): Promise<DispatchServiceResult<T>> {
  const baseUrl = getDeliveryDispatchApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      code: 'BACKEND_UNAVAILABLE',
      message: 'Delivery dispatch backend is not configured yet.',
    };
  }
  if (!options.accessToken) {
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Partner authentication is required.',
    };
  }

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${options.accessToken}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (response.ok) {
      return { ok: true, data: data as T };
    }

    const nestedError =
      data.error && typeof data.error === 'object'
        ? (data.error as Record<string, unknown>)
        : null;
    const msg =
      typeof nestedError?.message === 'string'
        ? nestedError.message
        : typeof data.message === 'string'
        ? data.message
        : `Request failed (HTTP ${response.status}).`;
    const errCode = typeof nestedError?.code === 'string' ? nestedError.code : '';

    let code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'OFFER_EXPIRED' | 'CONFLICT' | 'REJECTED' = 'REJECTED';
    if (response.status === 401) code = 'UNAUTHORIZED';
    else if (response.status === 403) code = 'FORBIDDEN';
    else if (response.status === 410 || errCode === 'OFFER_EXPIRED') code = 'OFFER_EXPIRED';
    else if (response.status === 409) code = 'CONFLICT';

    return { ok: false, code, message: msg };
  } catch {
    return {
      ok: false,
      code: 'BACKEND_UNAVAILABLE',
      message: 'Network error while contacting delivery dispatch service.',
    };
  }
}

export const deliveryDispatchService = {
  async getAvailability(accessToken: string | null): Promise<
    DispatchServiceResult<{ isOnline: boolean; accountStatus: string; updatedAt: string }>
  > {
    const res = await requestDispatchApi<Record<string, unknown>>('/riders/me', {
      method: 'GET',
      accessToken,
    });
    if (!res.ok) return res;
    const rider =
      res.data.rider && typeof res.data.rider === 'object'
        ? (res.data.rider as Record<string, unknown>)
        : res.data;
    return {
      ok: true,
      data: {
        isOnline: Boolean(rider.isOnline ?? false),
        accountStatus: String(rider.status ?? rider.accountStatus ?? 'APPROVED'),
        updatedAt: String(rider.updatedAt ?? new Date().toISOString()),
      },
    };
  },

  async setAvailability(
    accessToken: string | null,
    isOnline: boolean,
  ): Promise<
    DispatchServiceResult<{ isOnline: boolean; accountStatus: string; updatedAt: string }>
  > {
    const res = await requestDispatchApi<Record<string, unknown>>('/riders/status', {
      method: 'PATCH',
      accessToken,
      body: { isOnline },
    });
    if (!res.ok) return res;
    const rider =
      res.data.rider && typeof res.data.rider === 'object'
        ? (res.data.rider as Record<string, unknown>)
        : res.data;
    return {
      ok: true,
      data: {
        isOnline: Boolean(rider.isOnline ?? isOnline),
        accountStatus: String(rider.status ?? rider.accountStatus ?? 'APPROVED'),
        updatedAt: String(rider.updatedAt ?? new Date().toISOString()),
      },
    };
  },

  async listAvailableOffers(accessToken: string | null): Promise<
    DispatchServiceResult<{
      offers: DeliveryOffer[];
      activeAssignment: ActiveDeliveryTask | null;
    }>
  > {
    const res = await requestDispatchApi<
      | CloudRiderOrderRecord[]
      | { orders?: CloudRiderOrderRecord[]; availableOrders?: CloudRiderOrderRecord[]; activeOrder?: CloudRiderOrderRecord | null }
    >('/riders/orders', {
      method: 'GET',
      accessToken,
    });
    if (!res.ok) return res;

    const raw = res.data;
    const allOrders = Array.isArray(raw)
      ? raw
      : Array.isArray(raw.orders)
      ? raw.orders
      : [];
    const availablePool =
      !Array.isArray(raw) && Array.isArray(raw.availableOrders)
        ? raw.availableOrders
        : allOrders.filter(
            (o) => !o.riderId && !isTerminalOrderStatus(o.status),
          );

    const activeRecord =
      !Array.isArray(raw) && raw.activeOrder
        ? raw.activeOrder
        : allOrders.find(
            (o) => Boolean(o.riderId) && !isTerminalOrderStatus(o.status),
          ) || null;

    return {
      ok: true,
      data: {
        offers: availablePool.map(mapCloudOrderToDeliveryOffer),
        activeAssignment: activeRecord
          ? mapCloudOrderToActiveDelivery(activeRecord)
          : null,
      },
    };
  },

  async getOfferById(
    accessToken: string | null,
    offerId: string,
  ): Promise<DispatchServiceResult<{ offer: DeliveryOffer }>> {
    const listRes = await deliveryDispatchService.listAvailableOffers(accessToken);
    if (!listRes.ok) return listRes;
    const found = listRes.data.offers.find(
      (o) => o.id === offerId || o.orderId === offerId,
    );
    if (!found) {
      return {
        ok: false,
        code: 'OFFER_EXPIRED',
        message: 'Delivery request is no longer available.',
      };
    }
    return { ok: true, data: { offer: found } };
  },

  async acceptOffer(
    accessToken: string | null,
    orderId: string,
  ): Promise<DispatchServiceResult<{ assignment: ActiveDeliveryTask }>> {
    const res = await requestDispatchApi<
      CloudRiderOrderRecord | { order?: CloudRiderOrderRecord; assignment?: ActiveDeliveryTask }
    >(`/riders/orders/${encodeURIComponent(orderId)}/accept`, {
      method: 'POST',
      accessToken,
    });
    if (!res.ok) return res;

    if (
      res.data &&
      typeof res.data === 'object' &&
      'assignment' in res.data &&
      res.data.assignment
    ) {
      return { ok: true, data: { assignment: res.data.assignment } };
    }

    const rawOrder =
      res.data && typeof res.data === 'object' && 'order' in res.data && res.data.order
        ? res.data.order
        : (res.data as CloudRiderOrderRecord);

    if (!rawOrder || !rawOrder.id) {
      return {
        ok: false,
        code: 'REJECTED',
        message: 'Server did not return accepted order details.',
      };
    }

    return {
      ok: true,
      data: { assignment: mapCloudOrderToActiveDelivery(rawOrder) },
    };
  },

  async rejectOffer(
    accessToken: string | null,
    orderId: string,
    reason?: string,
  ): Promise<DispatchServiceResult<{ rejected: boolean; offerId: string }>> {
    const res = await requestDispatchApi<Record<string, unknown>>(
      `/riders/orders/${encodeURIComponent(orderId)}/reject`,
      {
        method: 'POST',
        accessToken,
        body: reason?.trim() ? { reason: reason.trim() } : {},
      },
    );
    if (!res.ok) return res;
    return { ok: true, data: { rejected: true, offerId: orderId } };
  },

  async getActiveAssignment(
    accessToken: string | null,
  ): Promise<DispatchServiceResult<{ assignment: ActiveDeliveryTask | null }>> {
    const listRes = await deliveryDispatchService.listAvailableOffers(accessToken);
    if (!listRes.ok) return listRes;
    return {
      ok: true,
      data: { assignment: listRes.data.activeAssignment },
    };
  },

  async getDeliveryHistory(
    accessToken: string | null,
    params?: { page?: number; limit?: number; status?: 'DELIVERED' | 'CANCELLED' },
  ): Promise<
    DispatchServiceResult<{
      page: number;
      limit: number;
      total: number;
      deliveries: DeliveryHistoryItem[];
    }>
  > {
    const res = await requestDispatchApi<
      CloudRiderOrderRecord[] | { orders?: CloudRiderOrderRecord[] }
    >('/riders/orders', {
      method: 'GET',
      accessToken,
    });
    if (!res.ok) return res;

    const allOrders = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.orders)
      ? res.data.orders
      : [];

    const terminalOrders = allOrders.filter((o) => {
      if (!isTerminalOrderStatus(o.status)) return false;
      if (params?.status) {
        return (o.status || '').toUpperCase() === params.status;
      }
      return true;
    });

    const deliveries: DeliveryHistoryItem[] = terminalOrders.map((o) => {
      const dt = o.createdAt ? new Date(o.createdAt) : null;
      const normalized = (o.status || '').toUpperCase();
      return {
        orderId: o.id,
        date: dt
          ? dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
          : '',
        time: dt
          ? dt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
          : '',
        amount: 0,
        pickup: o.restaurant?.name?.trim() || 'Restaurant',
        drop: o.address?.trim() || '',
        status: normalized === 'DELIVERED' || normalized === 'COMPLETED' ? 'COMPLETED' : 'CANCELLED',
      };
    });

    return {
      ok: true,
      data: {
        page: params?.page ?? 1,
        limit: params?.limit ?? 50,
        total: deliveries.length,
        deliveries,
      },
    };
  },

  async pickupOrder(
    accessToken: string | null,
    orderId: string,
    pickupOtp: string,
  ): Promise<DispatchServiceResult<{ assignment: ActiveDeliveryTask }>> {
    const cleanedOtp = pickupOtp.trim();
    if (!/^\d{4}$/.test(cleanedOtp)) {
      return {
        ok: false,
        code: 'REJECTED',
        message: 'Please enter a valid 4-digit pickup OTP.',
      };
    }

    const res = await requestDispatchApi<
      CloudRiderOrderRecord | { order?: CloudRiderOrderRecord; assignment?: ActiveDeliveryTask }
    >(`/riders/orders/${encodeURIComponent(orderId)}/pickup`, {
      method: 'PATCH',
      accessToken,
      body: { pickupOtp: cleanedOtp },
    });
    if (!res.ok) return res;

    if (
      res.data &&
      typeof res.data === 'object' &&
      'assignment' in res.data &&
      res.data.assignment
    ) {
      return { ok: true, data: { assignment: res.data.assignment } };
    }

    const rawOrder =
      res.data && typeof res.data === 'object' && 'order' in res.data && res.data.order
        ? res.data.order
        : (res.data as CloudRiderOrderRecord);

    if (!rawOrder || !rawOrder.id) {
      return {
        ok: false,
        code: 'REJECTED',
        message: 'Server did not return pickup confirmation.',
      };
    }

    const mapped = mapCloudOrderToActiveDelivery(rawOrder);
    return {
      ok: true,
      data: {
        assignment: {
          ...mapped,
          status:
            mapped.status === 'EN_ROUTE_PICKUP' || mapped.status === 'AT_RESTAURANT'
              ? 'PICKED_UP'
              : mapped.status,
        },
      },
    };
  },

  async completeOrder(
    accessToken: string | null,
    orderId: string,
    deliveryOtp: string,
  ): Promise<DispatchServiceResult<{ completed: boolean; orderId: string }>> {
    const cleanedOtp = deliveryOtp.trim();
    if (!/^\d{4}$/.test(cleanedOtp)) {
      return {
        ok: false,
        code: 'REJECTED',
        message: 'Please enter a valid 4-digit delivery OTP.',
      };
    }

    const res = await requestDispatchApi<Record<string, unknown>>(
      `/riders/orders/${encodeURIComponent(orderId)}/complete`,
      {
        method: 'PATCH',
        accessToken,
        body: { deliveryOtp: cleanedOtp },
      },
    );
    if (!res.ok) return res;

    return { ok: true, data: { completed: true, orderId } };
  },

  async uploadLocation(
    accessToken: string | null,
    _assignmentId: string,
    coords: { latitude: number; longitude: number; accuracyMeters?: number; recordedAt?: string },
  ): Promise<
    DispatchServiceResult<{
      id: string;
      currentLat: number;
      currentLng: number;
      lastLocationAt: string;
    }>
  > {
    const lat = coords.latitude;
    const lng = coords.longitude;
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180 ||
      (lat === 0 && lng === 0)
    ) {
      return {
        ok: false,
        code: 'REJECTED',
        message: 'Invalid GPS coordinates.',
      };
    }

    return requestDispatchApi<{
      id: string;
      currentLat: number;
      currentLng: number;
      lastLocationAt: string;
    }>('/riders/location', {
      method: 'PATCH',
      accessToken,
      body: {
        lat,
        lng,
      },
    });
  },
};
