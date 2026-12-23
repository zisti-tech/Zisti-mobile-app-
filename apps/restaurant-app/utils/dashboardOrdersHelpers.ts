import {
  MenuItem,
  RestaurantAnalyticsSummary,
  RestaurantOrderStage,
  RestaurantPartnerOrder,
} from '@zisti/shared';

export type BadgeTone = 'success' | 'warning' | 'error' | 'accent' | 'neutral';

export function getGreetingForHour(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getStageBadgeMeta(stage: RestaurantOrderStage): {
  label: string;
  tone: BadgeTone;
} {
  switch (stage) {
    case 'INCOMING':
      return { label: 'New Order', tone: 'accent' };
    case 'PREPARING':
      return { label: 'Preparing', tone: 'warning' };
    case 'READY_FOR_PICKUP':
      return { label: 'Ready for Pickup', tone: 'success' };
    case 'COMPLETED':
      return { label: 'Completed', tone: 'success' };
    case 'CANCELLED':
      return { label: 'Cancelled', tone: 'error' };
  }
}

export function filterOrdersByStage(
  orders: RestaurantPartnerOrder[],
  stage: RestaurantOrderStage,
): RestaurantPartnerOrder[] {
  return orders.filter((o) => o.stage === stage);
}

export function isUrgentOrder(order: RestaurantPartnerOrder): boolean {
  if (order.stage === 'INCOMING' && order.timerRemaining) {
    const mmss = order.timerRemaining.match(/^(\d{1,2}):(\d{2})$/);
    if (mmss) {
      const totalSecs = Number(mmss[1]) * 60 + Number(mmss[2]);
      return totalSecs <= 120;
    }
    const minsOnly = order.timerRemaining.match(/^(\d+)\s*m/i);
    if (minsOnly) {
      return Number(minsOnly[1]) <= 2;
    }
  }
  if (order.stage === 'PREPARING' && Boolean(order.cookingNotes?.trim())) {
    return true;
  }
  return false;
}

export interface DashboardMetrics {
  todayRevenue: number;
  totalOrders: number;
  pendingCount: number;
  preparingCount: number;
  readyCount: number;
  completedCount: number;
  cancelledCount: number;
  avgPrepMins: number;
  unavailableMenuCount: number;
}

export function computeDashboardMetrics(params: {
  orders: RestaurantPartnerOrder[];
  menu: MenuItem[];
  analytics: RestaurantAnalyticsSummary;
  baselineCompletedOrders: number;
}): DashboardMetrics {
  const { orders, menu, analytics, baselineCompletedOrders } = params;

  const pendingCount = orders.filter((o) => o.stage === 'INCOMING').length;
  const preparingCount = orders.filter((o) => o.stage === 'PREPARING').length;
  const readyCount = orders.filter((o) => o.stage === 'READY_FOR_PICKUP').length;
  const completedCount =
    baselineCompletedOrders +
    orders.filter((o) => o.stage === 'COMPLETED').length;
  const cancelledCount = orders.filter((o) => o.stage === 'CANCELLED').length;

  const totalOrders =
    completedCount + preparingCount + readyCount + cancelledCount + pendingCount;

  const unavailableMenuCount = menu.filter((item) => !item.isAvailable).length;

  return {
    todayRevenue: analytics.todayRevenue,
    totalOrders,
    pendingCount,
    preparingCount,
    readyCount,
    completedCount,
    cancelledCount,
    avgPrepMins: analytics.avgPrepMins,
    unavailableMenuCount,
  };
}
