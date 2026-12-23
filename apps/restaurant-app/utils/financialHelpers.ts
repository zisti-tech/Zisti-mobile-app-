import {
  RestaurantAnalyticsSummary,
  RestaurantPayoutRecord,
} from '@zisti/shared';
import { BadgeTone } from './dashboardOrdersHelpers';

export type AnalyticsPeriod = 'TODAY' | 'WEEK' | 'MONTH';
export type PayoutFilter = 'ALL' | 'PENDING' | 'PAID';

export function getAnalyticsRevenueForPeriod(
  analytics: RestaurantAnalyticsSummary,
  period: AnalyticsPeriod,
): { label: string; revenue: number } {
  switch (period) {
    case 'TODAY':
      return { label: "Today's Revenue", revenue: analytics.todayRevenue };
    case 'WEEK':
      return { label: 'This Week Revenue', revenue: analytics.weekRevenue };
    case 'MONTH':
      return { label: 'This Month Revenue', revenue: analytics.monthRevenue };
  }
}

export function getPayoutStatusMeta(
  status: RestaurantPayoutRecord['status'],
): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'SETTLED':
      return { label: 'Paid', tone: 'success' };
    case 'PROCESSING':
      return { label: 'Processing', tone: 'warning' };
    case 'SCHEDULED':
      return { label: 'Scheduled', tone: 'accent' };
  }
}

export interface PayoutSummary {
  pendingAmount: number;
  settledAmount: number;
  settledCount: number;
  pendingCount: number;
  upcomingPayout: RestaurantPayoutRecord | null;
}

export function computePayoutSummary(
  payouts: RestaurantPayoutRecord[],
): PayoutSummary {
  let pendingAmount = 0;
  let settledAmount = 0;
  let settledCount = 0;
  let pendingCount = 0;
  let upcomingPayout: RestaurantPayoutRecord | null = null;

  for (const item of payouts) {
    if (item.status === 'SETTLED') {
      settledAmount += item.netPayout;
      settledCount += 1;
    } else {
      pendingAmount += item.netPayout;
      pendingCount += 1;
      if (!upcomingPayout) {
        upcomingPayout = item;
      }
    }
  }

  return {
    pendingAmount,
    settledAmount,
    settledCount,
    pendingCount,
    upcomingPayout,
  };
}

export function filterPayoutsByStatus(
  payouts: RestaurantPayoutRecord[],
  filter: PayoutFilter,
): RestaurantPayoutRecord[] {
  if (filter === 'ALL') return payouts;
  if (filter === 'PAID') return payouts.filter((p) => p.status === 'SETTLED');
  return payouts.filter((p) => p.status !== 'SETTLED');
}
