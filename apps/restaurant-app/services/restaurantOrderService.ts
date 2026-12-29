import type { RestaurantOrderStage, RestaurantPartnerOrder } from '@zisti/shared';
import {
  requestRestaurantAuthApi,
  type RestaurantAuthResult,
} from './restaurantAuthService';

export interface CloudRestaurantOrderItem {
  id?: string;
  dishId?: string;
  quantity?: number;
  price?: number;
  dish?: {
    id?: string;
    name?: string | null;
    isVeg?: boolean | null;
    price?: number | null;
  } | null;
}

export interface CloudRestaurantOrderRecord {
  id: string;
  status?: string | null;
  totalAmount?: number | null;
  address?: string | null;
  paymentMethod?: string | null;
  createdAt?: string | null;
  placedAt?: string | null;
  prepMinutes?: number | null;
  cookingNotes?: string | null;
  cancellationReason?: string | null;
  user?: {
    id?: string;
    name?: string | null;
    phone?: string | null;
  } | null;
  rider?: {
    id?: string;
    name?: string | null;
    phone?: string | null;
  } | null;
  items?: CloudRestaurantOrderItem[];
}

export function mapCloudOrderStatusToStage(
  rawStatus?: string | null,
): RestaurantOrderStage {
  const normalized = (rawStatus || '').trim().toUpperCase();
  switch (normalized) {
    case 'PLACED':
    case 'ORDER_PLACED':
      return 'INCOMING';
    case 'ACCEPTED':
    case 'CONFIRMED':
    case 'ORDER_CONFIRMED':
    case 'PREPARING':
      return 'PREPARING';
    case 'READY_FOR_PICKUP':
      return 'READY_FOR_PICKUP';
    case 'OUT_FOR_DELIVERY':
    case 'PICKED_UP':
    case 'DELIVERED':
    case 'COMPLETED':
      return 'COMPLETED';
    case 'CANCELLED':
    case 'REJECTED':
    case 'FAILED':
      return 'CANCELLED';
    default:
      return 'INCOMING';
  }
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function formatPlacedAt(
  placedAt?: string | null,
  createdAt?: string | null,
): string {
  if (typeof placedAt === 'string' && placedAt.trim()) {
    return placedAt.trim();
  }
  if (typeof createdAt === 'string' && createdAt.trim()) {
    const parsed = new Date(createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
      });
    }
  }
  return '';
}

export function mapCloudOrderToPartnerOrder(
  raw: CloudRestaurantOrderRecord,
): RestaurantPartnerOrder {
  const placedAt = formatPlacedAt(raw.placedAt, raw.createdAt);

  const paymentRaw = (raw.paymentMethod || '').trim().toUpperCase();
  const paymentType: RestaurantPartnerOrder['paymentType'] =
    paymentRaw === 'COD' ? 'COD' : 'ONLINE_PAID';

  const items = Array.isArray(raw.items)
    ? raw.items
        .filter((it): it is CloudRestaurantOrderItem => Boolean(it && typeof it === 'object'))
        .map((it, idx) => ({
          id: it.id || it.dishId || `item-${idx}`,
          name: it.dish?.name?.trim() || 'Menu Item',
          quantity: Math.max(1, toFiniteNumber(it.quantity, 1)),
          price: Math.max(0, toFiniteNumber(it.price ?? it.dish?.price, 0)),
          isVeg: typeof it.dish?.isVeg === 'boolean' ? it.dish.isVeg : true,
        }))
    : [];

  return {
    id: String(raw.id).trim(),
    customerName: raw.user?.name?.trim() || 'Customer',
    customerPhone: raw.user?.phone?.trim() || '',
    deliveryArea: raw.address?.trim() || '',
    placedAt,
    amount: Math.max(0, toFiniteNumber(raw.totalAmount, 0)),
    paymentType,
    stage: mapCloudOrderStatusToStage(raw.status),
    prepMinutes: Math.max(1, toFiniteNumber(raw.prepMinutes, 20)),
    timerRemaining: '',
    cookingNotes: raw.cookingNotes?.trim() || undefined,
    riderName: raw.rider?.name?.trim() || undefined,
    rejectionReason: raw.cancellationReason?.trim() || undefined,
    items,
  };
}

export const restaurantOrderService = {
  async fetchMyOrders(
    accessToken: string,
  ): Promise<RestaurantAuthResult<RestaurantPartnerOrder[]>> {
    const res = await requestRestaurantAuthApi<
      CloudRestaurantOrderRecord[] | { orders?: CloudRestaurantOrderRecord[] }
    >('/restaurants/my-orders', {
      method: 'GET',
      accessToken,
    });

    if (!res.ok) return res;

    const rawList = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.orders)
      ? res.data.orders
      : [];

    const validRecords = rawList.filter(
      (record): record is CloudRestaurantOrderRecord =>
        Boolean(record && typeof record === 'object' && typeof record.id === 'string' && record.id.trim()),
    );

    return {
      ok: true,
      data: validRecords.map(mapCloudOrderToPartnerOrder),
    };
  },

  async updateOrderStatus(
    accessToken: string,
    orderId: string,
    status: 'ACCEPTED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'OUT_FOR_DELIVERY' | 'CANCELLED',
    reason?: string,
  ): Promise<RestaurantAuthResult<RestaurantPartnerOrder>> {
    const body: Record<string, unknown> = { status };
    if (reason?.trim()) {
      body.reason = reason.trim();
    }

    const res = await requestRestaurantAuthApi<
      CloudRestaurantOrderRecord | { order?: CloudRestaurantOrderRecord }
    >(`/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      accessToken,
      body,
    });

    if (!res.ok) return res;

    const raw =
      res.data && typeof res.data === 'object' && 'order' in res.data && res.data.order
        ? res.data.order
        : (res.data as CloudRestaurantOrderRecord);

    if (!raw || !raw.id) {
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Server did not return updated order details.',
      };
    }

    return { ok: true, data: mapCloudOrderToPartnerOrder(raw) };
  },

  async handoverOrder(
    accessToken: string,
    orderId: string,
    pickupOtp?: string,
  ): Promise<RestaurantAuthResult<RestaurantPartnerOrder>> {
    const body: Record<string, unknown> = {};
    if (pickupOtp?.trim()) {
      body.pickupOtp = pickupOtp.trim();
    }

    const res = await requestRestaurantAuthApi<
      CloudRestaurantOrderRecord | { order?: CloudRestaurantOrderRecord }
    >(`/orders/${encodeURIComponent(orderId)}/handover`, {
      method: 'PATCH',
      accessToken,
      body,
    });

    if (!res.ok) return res;

    const raw =
      res.data && typeof res.data === 'object' && 'order' in res.data && res.data.order
        ? res.data.order
        : (res.data as CloudRestaurantOrderRecord);

    if (!raw || !raw.id) {
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Server did not return handover confirmation.',
      };
    }

    return { ok: true, data: mapCloudOrderToPartnerOrder(raw) };
  },

  async completeOrder(
    accessToken: string,
    orderId: string,
  ): Promise<RestaurantAuthResult<RestaurantPartnerOrder>> {
    const res = await requestRestaurantAuthApi<
      CloudRestaurantOrderRecord | { order?: CloudRestaurantOrderRecord }
    >(`/orders/${encodeURIComponent(orderId)}/complete`, {
      method: 'PATCH',
      accessToken,
    });

    if (!res.ok) return res;

    const raw =
      res.data && typeof res.data === 'object' && 'order' in res.data && res.data.order
        ? res.data.order
        : (res.data as CloudRestaurantOrderRecord);

    if (!raw || !raw.id) {
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Server did not return order completion confirmation.',
      };
    }

    return { ok: true, data: mapCloudOrderToPartnerOrder(raw) };
  },
};
