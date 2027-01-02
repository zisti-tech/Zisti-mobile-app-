import type { CartItem, DeliveryLiveLocation, Order, OrderStatus } from '@zisti/shared';
import { getCustomerApiUrl } from '../utils/apiConfig';
import { customerApiRequest } from './apiClient';
import { evaluateLocationFreshness, isValidGpsCoordinate } from './realtimeTrackingService';

export interface OrderQuoteItemInput {
  dishId: string;
  quantity: number;
  addons?: string[] | null;
}

export interface ServerOrderQuote {
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  gst: number;
  discount: number;
  tipAmount: number;
  totalAmount: number;
  items: { dishId: string; quantity: number; price: number }[];
}

export type OrderQuoteResult =
  | { ok: true; quote: ServerOrderQuote }
  | { ok: false; code: string; message: string };

export interface CreateCloudOrderResultData {
  order: {
    id: string;
    totalAmount: number;
    tipAmount?: number;
    status: string;
    address: string;
    couponCode?: string | null;
    deliveryOtp?: string | null;
  };
  quote?: ServerOrderQuote;
}

export type CreateOrderResult =
  | { ok: true; data: CreateCloudOrderResultData }
  | { ok: false; code: string; message: string };

export type FetchOrderResult =
  | {
      ok: true;
      order: Order;
      riderLocation?: DeliveryLiveLocation | null;
      etaMinutes?: number | null;
    }
  | {
      ok: false;
      code: 'ENDPOINT_NOT_CONFIGURED' | 'NOT_FOUND' | 'UNAUTHORIZED' | 'NETWORK_ERROR';
      message: string;
    };

export type FetchMyOrdersResult =
  | { ok: true; orders: Order[] }
  | {
      ok: false;
      code: 'ENDPOINT_NOT_CONFIGURED' | 'UNAUTHORIZED' | 'NETWORK_ERROR';
      message: string;
    };

export type CancelOrderResult =
  | { ok: true; order: Order }
  | { ok: false; code: 'ENDPOINT_NOT_CONFIGURED' | 'REJECTED' | 'UNAUTHORIZED' | 'NETWORK_ERROR'; message: string };

export interface CloudOrderItemRecord {
  id?: string;
  dishId?: string;
  quantity?: number;
  price?: number;
  addons?: string[] | null;
  dish?: {
    id?: string;
    name?: string;
    price?: number;
    isVeg?: boolean;
    image?: string | null;
    description?: string | null;
    category?: string | null;
  } | null;
  menuItem?: CartItem['menuItem'];
  selectedCustomisations?: CartItem['selectedCustomisations'];
}

export interface CloudOrderRecord {
  id: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  user?: { id?: string; name?: string; phone?: string } | null;
  restaurantId?: string;
  restaurant?: {
    id?: string;
    name?: string;
    address?: string | { fullAddress?: string; coordinates?: { latitude: number; longitude: number } } | null;
    phone?: string | null;
    image?: string | null;
    imageUrl?: string | null;
    lat?: number | null;
    lng?: number | null;
    latitude?: number | null;
    longitude?: number | null;
    coordinates?: { latitude: number; longitude: number };
  } | null;
  items?: CloudOrderItemRecord[];
  subtotal?: number;
  deliveryFee?: number;
  platformFee?: number;
  gst?: number;
  discount?: number;
  tipAmount?: number;
  totalAmount?: number;
  pricing?: Order['pricing'];
  address?: string;
  deliveryCoords?: { lat: number; lng: number } | null;
  deliveryAddress?: Order['deliveryAddress'];
  couponCode?: string | null;
  paymentMethod?: string;
  status?: string;
  deliveryOtp?: string | null;
  otp?: string | null;
  otpExpiresAt?: string;
  createdAt?: string;
  placedAt?: string;
  estimatedDeliveryTime?: string;
  cancellationReason?: string | null;
  rider?: {
    id?: string;
    name?: string;
    phone?: string;
    rating?: number;
    vehicleNumber?: string;
  } | null;
  riderLocation?: {
    riderId?: string;
    lat: number;
    lng: number;
    etaMinutes?: number;
    updatedAt?: string | null;
  } | null;
  deliveryPartner?: Order['deliveryPartner'];
}

export function mapCloudOrderStatus(rawStatus: string | undefined | null): OrderStatus {
  const normalized = (rawStatus || '').trim().toUpperCase();
  switch (normalized) {
    case 'PLACED':
    case 'ORDER_PLACED':
      return 'ORDER_PLACED';
    case 'ACCEPTED':
    case 'CONFIRMED':
    case 'ORDER_CONFIRMED':
      return 'ORDER_CONFIRMED';
    case 'PREPARING':
      return 'PREPARING';
    case 'READY_FOR_PICKUP':
      return 'READY_FOR_PICKUP';
    case 'PICKED_UP':
      return 'PICKED_UP';
    case 'OUT_FOR_DELIVERY':
      return 'OUT_FOR_DELIVERY';
    case 'DELIVERED':
      return 'DELIVERED';
    case 'CANCELLED':
      return 'CANCELLED';
    case 'REJECTED':
      return 'REJECTED';
    case 'FAILED':
      return 'FAILED';
    default:
      return 'ORDER_PLACED';
  }
}

export function mapCloudOrderToOrder(raw: CloudOrderRecord): Order {
  const restaurantId = raw.restaurant?.id || raw.restaurantId || '';
  const rawRestAddr = raw.restaurant?.address;
  const restaurantAddress =
    typeof rawRestAddr === 'string'
      ? rawRestAddr
      : rawRestAddr?.fullAddress || '';

  const rawRestLat = raw.restaurant?.lat ?? raw.restaurant?.latitude;
  const rawRestLng = raw.restaurant?.lng ?? raw.restaurant?.longitude;
  const restCoords =
    raw.restaurant?.coordinates ||
    (typeof rawRestAddr === 'object' && rawRestAddr?.coordinates) ||
    (typeof rawRestLat === 'number' && typeof rawRestLng === 'number'
      ? { latitude: rawRestLat, longitude: rawRestLng }
      : { latitude: 0, longitude: 0 });

  const mappedItems: CartItem[] = (raw.items || []).map((item, idx) => {
    const unitPrice = Number(item.price ?? item.dish?.price ?? item.menuItem?.price ?? 0);
    const qty = Number(item.quantity ?? 1);
    const dishId = item.dishId || item.dish?.id || item.menuItem?.id || `item-${idx}`;
    const dishName = item.dish?.name || item.menuItem?.name || 'Menu Item';
    const customisations =
      item.selectedCustomisations ||
      (Array.isArray(item.addons)
        ? item.addons.map((addon, aIdx) => ({
            groupId: 'addons',
            groupTitle: 'Add-ons',
            optionId: `addon-${aIdx}`,
            optionName: String(addon),
            additionalPrice: 0,
          }))
        : undefined);

    return {
      id: item.id || `${dishId}-${idx}`,
      menuItem: item.menuItem || {
        id: dishId,
        name: dishName,
        description: item.dish?.description || '',
        price: unitPrice,
        imageUrl: item.dish?.image || '',
        category: item.dish?.category || 'Popular',
        isVeg: item.dish?.isVeg ?? true,
        isAvailable: true,
      },
      quantity: qty,
      restaurantId,
      restaurantName: raw.restaurant?.name || 'Restaurant',
      selectedCustomisations: customisations,
    };
  });

  const itemTotal = Number(
    raw.pricing?.itemTotal ??
      raw.subtotal ??
      mappedItems.reduce((sum, i) => sum + i.menuItem.price * i.quantity, 0)
  );
  const deliveryFee = Number(raw.pricing?.deliveryFee ?? raw.deliveryFee ?? 0);
  const platformFee = Number(raw.pricing?.platformFee ?? raw.platformFee ?? 0);
  const taxes = Number(raw.pricing?.taxes ?? raw.gst ?? 0);
  const discount = Number(raw.pricing?.discount ?? raw.discount ?? 0);
  const grandTotal = Number(
    raw.pricing?.grandTotal ??
      raw.totalAmount ??
      Math.max(0, itemTotal + deliveryFee + platformFee + taxes - discount)
  );

  const validRiderLocation =
    raw.riderLocation &&
    isValidGpsCoordinate(raw.riderLocation.lat, raw.riderLocation.lng)
      ? raw.riderLocation
      : null;

  const riderSource = raw.deliveryPartner || raw.rider;
  const deliveryPartner: Order['deliveryPartner'] =
    riderSource && riderSource.id
      ? {
          id: riderSource.id,
          name: riderSource.name || 'Delivery Partner',
          phone: riderSource.phone || '',
          rating: Number(riderSource.rating ?? 0),
          vehicleNumber: riderSource.vehicleNumber || '',
          currentLocation: validRiderLocation
            ? { latitude: validRiderLocation.lat, longitude: validRiderLocation.lng }
            : 'currentLocation' in riderSource &&
              riderSource.currentLocation &&
              typeof (riderSource.currentLocation as { latitude?: unknown }).latitude === 'number' &&
              typeof (riderSource.currentLocation as { longitude?: unknown }).longitude === 'number'
            ? (riderSource.currentLocation as { latitude: number; longitude: number })
            : { latitude: 0, longitude: 0 },
        }
      : undefined;

  const placedAtFormatted = raw.placedAt
    ? raw.placedAt
    : raw.createdAt
    ? new Date(raw.createdAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

  const deliveryOtp =
    typeof raw.deliveryOtp === 'string' && raw.deliveryOtp.trim()
      ? raw.deliveryOtp.trim()
      : typeof raw.otp === 'string' && raw.otp.trim()
      ? raw.otp.trim()
      : '';

  const rawPayment = (raw.paymentMethod || 'UPI').toUpperCase();
  const paymentMethod: Order['paymentMethod'] =
    rawPayment === 'CARD' || rawPayment === 'COD' || rawPayment === 'WALLET'
      ? rawPayment
      : 'UPI';

  const mappedDeliveryCoords =
    raw.deliveryCoords && isValidGpsCoordinate(raw.deliveryCoords.lat, raw.deliveryCoords.lng)
      ? { latitude: raw.deliveryCoords.lat, longitude: raw.deliveryCoords.lng }
      : { latitude: 0, longitude: 0 };

  const etaFromRider =
    typeof validRiderLocation?.etaMinutes === 'number' &&
    Number.isFinite(validRiderLocation.etaMinutes) &&
    validRiderLocation.etaMinutes > 0
      ? `${Math.round(validRiderLocation.etaMinutes)} mins`
      : null;

  return {
    id: raw.id,
    customerId: raw.customerId || raw.user?.id || '',
    customerName: raw.customerName || raw.user?.name || 'Customer',
    customerPhone: raw.customerPhone || raw.user?.phone || '',
    deliveryAddress: raw.deliveryAddress || {
      label: 'Delivery Address',
      addressLine: raw.address || '',
      city: '',
      pincode: '',
      coordinates: mappedDeliveryCoords,
    },
    restaurant: {
      id: restaurantId,
      name: raw.restaurant?.name || 'Restaurant',
      address: restaurantAddress,
      imageUrl: raw.restaurant?.imageUrl || raw.restaurant?.image || undefined,
      phone: raw.restaurant?.phone || undefined,
      coordinates: restCoords,
    },
    items: mappedItems,
    pricing: {
      itemTotal,
      deliveryFee,
      platformFee,
      taxes,
      discount,
      grandTotal,
    },
    couponApplied: raw.couponCode
      ? {
          code: raw.couponCode,
          title: raw.couponCode,
          description: '',
          minOrderValue: 0,
        }
      : null,
    paymentMethod,
    status: mapCloudOrderStatus(raw.status),
    otp: deliveryOtp,
    otpExpiresAt: raw.otpExpiresAt,
    placedAt: placedAtFormatted,
    estimatedDeliveryTime: etaFromRider || raw.estimatedDeliveryTime || '30-40 mins',
    cancellationReason: raw.cancellationReason || undefined,
    deliveryPartner,
  };
}

export function mapCloudRiderLocation(
  raw: CloudOrderRecord,
): DeliveryLiveLocation | null {
  const rl = raw.riderLocation;
  if (!rl || !isValidGpsCoordinate(rl.lat, rl.lng)) {
    return null;
  }
  const updatedAt = rl.updatedAt || new Date().toISOString();
  const base: DeliveryLiveLocation = {
    orderId: raw.id,
    deliveryPartnerId: rl.riderId || raw.rider?.id || raw.deliveryPartner?.id || '',
    latitude: rl.lat,
    longitude: rl.lng,
    updatedAt,
    availability: 'LIVE',
  };
  return {
    ...base,
    availability: evaluateLocationFreshness(base),
  };
}

export function getOrdersApiBaseUrl(): string {
  return getCustomerApiUrl(process.env.EXPO_PUBLIC_ORDERS_API_URL);
}

/**
 * Fetches an order from the configured backend API.
 * When EXPO_PUBLIC_ORDERS_API_URL is unset, returns an in-session order if available,
 * and never fabricates active orders in production.
 */
export async function requestOrderQuote(params: {
  restaurantId: string;
  items: OrderQuoteItemInput[];
  couponCode?: string | null;
  tipAmount?: number;
}): Promise<OrderQuoteResult> {
  const baseUrl = getOrdersApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      code: 'ENDPOINT_NOT_CONFIGURED',
      message: 'Order pricing service is not configured yet.',
    };
  }
  const res = await customerApiRequest<ServerOrderQuote>('/orders/quote', {
    method: 'POST',
    auth: true,
    overrideBaseUrl: process.env.EXPO_PUBLIC_ORDERS_API_URL,
    body: {
      restaurantId: params.restaurantId,
      items: params.items,
      ...(params.couponCode ? { couponCode: params.couponCode } : {}),
      ...(typeof params.tipAmount === 'number' ? { tipAmount: params.tipAmount } : {}),
    },
  });
  if (!res.ok) {
    return { ok: false, code: res.code, message: res.message };
  }
  return { ok: true, quote: res.data };
}

export async function createCloudOrder(params: {
  restaurantId: string;
  items: OrderQuoteItemInput[];
  address: string;
  couponCode?: string | null;
  tipAmount?: number;
  idempotencyKey?: string;
}): Promise<CreateOrderResult> {
  const baseUrl = getOrdersApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      code: 'ENDPOINT_NOT_CONFIGURED',
      message: 'Order placement service is not configured yet.',
    };
  }
  const res = await customerApiRequest<
    CreateCloudOrderResultData | CreateCloudOrderResultData['order']
  >('/orders', {
    method: 'POST',
    auth: true,
    overrideBaseUrl: process.env.EXPO_PUBLIC_ORDERS_API_URL,
    body: {
      restaurantId: params.restaurantId,
      items: params.items,
      address: params.address,
      ...(params.couponCode ? { couponCode: params.couponCode } : {}),
      ...(typeof params.tipAmount === 'number' ? { tipAmount: params.tipAmount } : {}),
      ...(params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {}),
    },
  });
  if (!res.ok) {
    return { ok: false, code: res.code, message: res.message };
  }
  const raw = res.data as Record<string, unknown>;
  const order = (
    raw.order && typeof raw.order === 'object' ? raw.order : raw
  ) as CreateCloudOrderResultData['order'];
  const quote =
    raw.quote && typeof raw.quote === 'object'
      ? (raw.quote as ServerOrderQuote)
      : undefined;
  return { ok: true, data: { order, quote } };
}

export async function fetchMyOrders(): Promise<FetchMyOrdersResult> {
  const baseUrl = getOrdersApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      code: 'ENDPOINT_NOT_CONFIGURED',
      message: 'Orders service is not configured yet.',
    };
  }

  const res = await customerApiRequest<
    CloudOrderRecord[] | { orders?: CloudOrderRecord[] }
  >('/orders/my-orders', {
    method: 'GET',
    auth: true,
    overrideBaseUrl: process.env.EXPO_PUBLIC_ORDERS_API_URL,
  });

  if (!res.ok) {
    if (res.code === 'UNAUTHORIZED' || res.status === 401 || res.status === 403) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Please log in to view your orders.',
      };
    }
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: res.message,
    };
  }

  const list = Array.isArray(res.data)
    ? res.data
    : Array.isArray(res.data?.orders)
    ? res.data.orders
    : [];

  return {
    ok: true,
    orders: list.map(mapCloudOrderToOrder),
  };
}

export async function fetchOrderById(
  orderId: string,
  inSessionOrder?: Order | null
): Promise<FetchOrderResult> {
  const baseUrl = getOrdersApiBaseUrl();

  if (!baseUrl) {
    if (inSessionOrder && (!orderId || inSessionOrder.id === orderId)) {
      return { ok: true, order: inSessionOrder };
    }
    return {
      ok: false,
      code: 'ENDPOINT_NOT_CONFIGURED',
      message: 'Live order tracking backend is not configured yet.',
    };
  }

  const res = await customerApiRequest<
    { order?: CloudOrderRecord } | CloudOrderRecord
  >(`/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
    auth: true,
    overrideBaseUrl: process.env.EXPO_PUBLIC_ORDERS_API_URL,
  });

  if (!res.ok) {
    if (res.code === 'UNAUTHORIZED' || res.status === 401 || res.status === 403) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'You are not authorized to view this order.',
      };
    }
    if (res.code === 'NOT_FOUND' || res.status === 404) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: `Order #${orderId} could not be found.`,
      };
    }
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: res.message,
    };
  }

  const raw = res.data as { order?: CloudOrderRecord } | CloudOrderRecord;
  const orderRecord =
    raw && typeof raw === 'object' && 'order' in raw && raw.order
      ? raw.order
      : (raw as CloudOrderRecord);

  if (!orderRecord || !orderRecord.id) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Order payload from server was invalid.',
    };
  }

  const mappedOrder = mapCloudOrderToOrder(orderRecord);
  const mappedRiderLocation = mapCloudRiderLocation(orderRecord);
  const etaMinutes =
    typeof orderRecord.riderLocation?.etaMinutes === 'number' &&
    Number.isFinite(orderRecord.riderLocation.etaMinutes)
      ? orderRecord.riderLocation.etaMinutes
      : null;

  return {
    ok: true,
    order: mappedOrder,
    riderLocation: mappedRiderLocation,
    etaMinutes,
  };
}

/**
 * Requests order cancellation from the backend. Never simulates a cancellation
 * when the backend endpoint is unavailable.
 */
export async function cancelOrderById(
  orderId: string,
  reason: string = 'Cancelled by customer'
): Promise<CancelOrderResult> {
  const baseUrl = getOrdersApiBaseUrl();

  if (!baseUrl) {
    return {
      ok: false,
      code: 'ENDPOINT_NOT_CONFIGURED',
      message:
        'Order cancellation requires the live Zisti orders backend, which is not configured yet.',
    };
  }

  const res = await customerApiRequest<
    { order?: CloudOrderRecord; message?: string } | CloudOrderRecord
  >(`/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'PATCH',
    auth: true,
    overrideBaseUrl: process.env.EXPO_PUBLIC_ORDERS_API_URL,
    body: { reason },
  });

  if (!res.ok) {
    if (res.code === 'UNAUTHORIZED' || res.status === 401 || res.status === 403) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'You are not authorized to cancel this order.',
      };
    }
    if (res.status >= 400 && res.status < 500) {
      return {
        ok: false,
        code: 'REJECTED',
        message: res.message,
      };
    }
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: res.message,
    };
  }

  const raw = res.data as { order?: CloudOrderRecord } | CloudOrderRecord;
  const orderRecord =
    raw && typeof raw === 'object' && 'order' in raw && raw.order
      ? raw.order
      : (raw as CloudOrderRecord);

  if (!orderRecord || !orderRecord.id) {
    return {
      ok: false,
      code: 'REJECTED',
      message: 'Server did not return an updated order confirmation.',
    };
  }

  return { ok: true, order: mapCloudOrderToOrder(orderRecord) };
}
