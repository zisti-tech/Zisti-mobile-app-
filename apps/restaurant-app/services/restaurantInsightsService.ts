import type {
  RestaurantAnalyticsSummary,
  RestaurantPartnerOrder,
  RestaurantPayoutRecord,
  RestaurantReviewRecord,
} from '@zisti/shared';
import {
  requestRestaurantAuthApi,
  type RestaurantAuthResult,
} from './restaurantAuthService';

export interface CloudPayoutSummary {
  pendingAmount: number;
  settledAmount: number;
  settledCount: number;
  totalRevenue: number;
  history: RestaurantPayoutRecord[];
}

export interface CloudRestaurantReviewRecord {
  id: string;
  orderId?: string | null;
  rating: number;
  comment?: string | null;
  createdAt?: string | null;
  user?: {
    id?: string;
    name?: string | null;
  } | null;
}

export function mapCloudPayoutSummary(
  raw: Record<string, unknown>,
): CloudPayoutSummary {
  const pendingAmount = Number(
    raw.pendingAmount ?? raw.pendingSettlement ?? raw.pendingBalance ?? 0,
  );
  const settledAmount = Number(
    raw.settledAmount ?? raw.totalPaidOut ?? raw.paidAmount ?? raw.settledTotal ?? 0,
  );
  const settledCount = Number(
    raw.settledCount ?? raw.completedSettlements ?? raw.payoutCount ?? 0,
  );
  const totalRevenue = Number(
    raw.totalRevenue ?? raw.totalEarnings ?? raw.grossSales ?? settledAmount + pendingAmount,
  );
  const rawHistory = Array.isArray(raw.history)
    ? raw.history
    : Array.isArray(raw.payouts)
    ? raw.payouts
    : Array.isArray(raw.transactions)
    ? raw.transactions
    : [];

  return {
    pendingAmount: Number.isFinite(pendingAmount) ? pendingAmount : 0,
    settledAmount: Number.isFinite(settledAmount) ? settledAmount : 0,
    settledCount: Number.isFinite(settledCount) ? settledCount : 0,
    totalRevenue: Number.isFinite(totalRevenue) ? totalRevenue : 0,
    history: rawHistory as RestaurantPayoutRecord[],
  };
}

export function mapCloudReviewRecord(
  raw: CloudRestaurantReviewRecord,
): RestaurantReviewRecord {
  const createdAt = raw.createdAt
    ? new Date(raw.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
  return {
    id: raw.id,
    orderId: raw.orderId || '',
    customerName: raw.user?.name?.trim() || 'Zisti Customer',
    rating: Number(raw.rating ?? 0),
    comment: typeof raw.comment === 'string' ? raw.comment.trim() : '',
    orderedItems: [],
    createdAt,
  };
}

export function deriveAnalyticsFromServerData(
  orders: RestaurantPartnerOrder[],
  payoutSummary: CloudPayoutSummary | null,
): RestaurantAnalyticsSummary {
  const completedOrders = orders.filter((o) => o.stage === 'COMPLETED');
  const nonCancelledOrders = orders.filter((o) => o.stage !== 'CANCELLED');

  const ordersRevenue = completedOrders.reduce((sum, o) => sum + o.amount, 0);
  const totalRevenue = payoutSummary?.totalRevenue || ordersRevenue;

  const avgOrderValue =
    completedOrders.length > 0
      ? Math.round(ordersRevenue / completedOrders.length)
      : 0;

  const acceptanceRate =
    orders.length > 0
      ? Math.round((nonCancelledOrders.length / orders.length) * 100)
      : 0;

  const avgPrepMins =
    orders.length > 0
      ? Math.round(
          orders.reduce((sum, o) => sum + (o.prepMinutes || 0), 0) / orders.length,
        )
      : 0;

  return {
    todayRevenue: ordersRevenue,
    weekRevenue: totalRevenue,
    monthRevenue: totalRevenue,
    avgOrderValue,
    acceptanceRate,
    avgPrepMins,
    topDishes: [],
    hourlyOrders: [],
  };
}

export const restaurantInsightsService = {
  async fetchPayoutSummary(
    accessToken: string,
  ): Promise<RestaurantAuthResult<CloudPayoutSummary>> {
    const res = await requestRestaurantAuthApi<Record<string, unknown>>(
      '/restaurants/my-payout-summary',
      {
        method: 'GET',
        accessToken,
      },
    );
    if (!res.ok) return res;
    const container =
      res.data.summary && typeof res.data.summary === 'object'
        ? (res.data.summary as Record<string, unknown>)
        : res.data;
    return { ok: true, data: mapCloudPayoutSummary(container) };
  },

  async fetchRestaurantReviews(
    accessToken: string | null,
    restaurantId: string,
  ): Promise<RestaurantAuthResult<RestaurantReviewRecord[]>> {
    if (!restaurantId) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Restaurant profile ID is unavailable.',
      };
    }
    const res = await requestRestaurantAuthApi<
      | CloudRestaurantReviewRecord[]
      | { reviews?: CloudRestaurantReviewRecord[]; data?: CloudRestaurantReviewRecord[] }
    >(`/restaurants/${encodeURIComponent(restaurantId)}/reviews`, {
      method: 'GET',
      accessToken: accessToken ?? undefined,
    });
    if (!res.ok) return res;

    const list = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.reviews)
      ? res.data.reviews
      : Array.isArray(res.data?.data)
      ? res.data.data
      : [];

    return { ok: true, data: list.map(mapCloudReviewRecord) };
  },

  async updateRestaurantStatus(
    accessToken: string,
    isOpen: boolean,
  ): Promise<RestaurantAuthResult<{ isOnline: boolean }>> {
    const res = await requestRestaurantAuthApi<Record<string, unknown>>(
      '/restaurants/my-restaurant/status',
      {
        method: 'PATCH',
        accessToken,
        body: { isOpen },
      },
    );
    if (!res.ok) return res;
    const restaurant =
      res.data.restaurant && typeof res.data.restaurant === 'object'
        ? (res.data.restaurant as Record<string, unknown>)
        : res.data;
    const confirmedOpen =
      typeof restaurant.isOpen === 'boolean'
        ? restaurant.isOpen
        : typeof restaurant.isOnline === 'boolean'
        ? restaurant.isOnline
        : isOpen;
    return { ok: true, data: { isOnline: confirmedOpen } };
  },
};
