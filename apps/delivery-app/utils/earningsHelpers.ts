import { DeliveryHistoryItem, DeliveryPartnerProfile } from '@zisti/shared';
import { maskAccountNumber } from './onboardingValidation';
import { normalizeOrderId } from './ordersListHelpers';

export type EarningsPeriod = 'TODAY' | 'WEEK' | 'MONTH';

export type PayoutStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED';

export interface EarningsBreakdown {
  basePay?: number;
  distancePay?: number;
  incentives?: number;
  bonuses?: number;
  adjustments?: number;
  deductions?: number;
  totalPayable: number;
}

export interface EarningsDailyPoint {
  dateKey: string;
  label: string;
  amount: number;
  deliveries: number;
}

export interface EarningsTransaction {
  orderId: string;
  restaurantOrReference: string;
  date: string;
  time: string;
  deliveryPayment: number;
  incentive?: number;
  finalAmount: number;
  status: 'COMPLETED' | 'CANCELLED';
  paymentStatus: PayoutStatus;
}

export interface PayoutHistoryEntry {
  id: string;
  date: string;
  amount: number;
  status: PayoutStatus;
  reference?: string;
}

export interface PayoutSummary {
  availableBalance?: number;
  pendingAmount?: number;
  lastCompletedPayout?: {
    amount: number;
    date: string;
    status: PayoutStatus;
  };
  history: PayoutHistoryEntry[];
}

export interface PartnerBankSummary {
  bankName: string;
  maskedAccountNumber: string;
  ifscCode?: string;
}

export interface RemoteEarningsPayload {
  totalEarnings: number;
  completedDeliveries: number;
  dateRangeLabel?: string;
  previousPeriodDelta?: { amount: number; label: string } | null;
  breakdown?: EarningsBreakdown | null;
  dailySeries?: EarningsDailyPoint[];
  transactions?: EarningsTransaction[];
  payout?: PayoutSummary | null;
  bankAccount?: {
    bankName: string;
    accountNumber?: string;
    maskedAccountNumber?: string;
    ifscCode?: string;
  } | null;
}

export interface EarningsViewModel {
  period: EarningsPeriod;
  availability: 'READY' | 'EMPTY' | 'UNAVAILABLE';
  unavailableReason?: string;
  isDevPreview: boolean;
  dateRangeLabel: string;
  totalEarnings: number | null;
  completedDeliveries: number | null;
  previousPeriodDelta: { amount: number; label: string } | null;
  breakdown: EarningsBreakdown | null;
  chartPoints: EarningsDailyPoint[];
  transactions: EarningsTransaction[];
  payout: PayoutSummary | null;
  bankAccount: PartnerBankSummary | null;
}

export function getPeriodDateRangeLabel(
  period: EarningsPeriod,
  now: Date = new Date(),
): string {
  const formatter = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
  });

  if (period === 'TODAY') {
    return `Today, ${formatter.format(now)}`;
  }

  if (period === 'WEEK') {
    const start = new Date(now);
    const day = start.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diffToMonday);
    return `${formatter.format(start)} – ${formatter.format(now)}`;
  }

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  return `${formatter.format(monthStart)} – ${formatter.format(now)}`;
}

export function sanitizeBankSummary(
  bank?: {
    bankName?: string;
    accountNumber?: string;
    maskedAccountNumber?: string;
    ifscCode?: string;
  } | null,
): PartnerBankSummary | null {
  if (!bank || !bank.bankName?.trim()) {
    return null;
  }

  let masked: string | null = null;
  if (bank.maskedAccountNumber?.trim()) {
    const cleanMasked = bank.maskedAccountNumber.trim();
    const digitsTail = cleanMasked.replace(/\D/g, '').slice(-4);
    masked = digitsTail ? `•••••••• ${digitsTail}` : null;
  } else if (bank.accountNumber?.trim()) {
    const digitsOnly = bank.accountNumber.replace(/\s+/g, '');
    masked = maskAccountNumber(digitsOnly) || null;
  }
  if (!masked) return null;

  return {
    bankName: bank.bankName.trim(),
    maskedAccountNumber: masked,
    ifscCode: bank.ifscCode?.trim() ? bank.ifscCode.trim().toUpperCase() : undefined,
  };
}

export function mapHistoryItemsToTransactions(
  history: readonly DeliveryHistoryItem[],
): EarningsTransaction[] {
  const seen = new Set<string>();
  const transactions: EarningsTransaction[] = [];

  for (const item of history) {
    const cleanId = normalizeOrderId(item.orderId);
    if (!cleanId || seen.has(cleanId)) continue;
    seen.add(cleanId);

    const isCancelled = item.status === 'CANCELLED';
    const finalAmount = isCancelled ? 0 : Math.max(0, Number(item.amount) || 0);

    transactions.push({
      orderId: `#${cleanId}`,
      restaurantOrReference: item.pickup,
      date: item.date,
      time: item.time,
      deliveryPayment: finalAmount,
      finalAmount,
      status: item.status,
      paymentStatus: isCancelled ? 'FAILED' : 'PENDING',
    });
  }

  return transactions;
}

export function buildEarningsViewModel(params: {
  period: EarningsPeriod;
  profile: (DeliveryPartnerProfile & { payoutAccountLabel?: string }) | null;
  history: readonly DeliveryHistoryItem[];
  isDevMode: boolean;
  backendConfigured: boolean;
  remoteData?: RemoteEarningsPayload | null;
  now?: Date;
}): EarningsViewModel {
  const {
    period,
    profile,
    history,
    isDevMode,
    backendConfigured,
    remoteData,
    now = new Date(),
  } = params;

  const dateRangeLabel =
    remoteData?.dateRangeLabel || getPeriodDateRangeLabel(period, now);

  // 1. Live backend response takes precedence when available.
  if (backendConfigured && remoteData) {
    const transactions = remoteData.transactions ?? [];
    const hasActivity =
      remoteData.totalEarnings > 0 ||
      remoteData.completedDeliveries > 0 ||
      transactions.length > 0;

    return {
      period,
      availability: hasActivity ? 'READY' : 'EMPTY',
      isDevPreview: false,
      dateRangeLabel,
      totalEarnings: remoteData.totalEarnings,
      completedDeliveries: remoteData.completedDeliveries,
      previousPeriodDelta: remoteData.previousPeriodDelta ?? null,
      breakdown: remoteData.breakdown ?? null,
      chartPoints: remoteData.dailySeries ?? [],
      transactions,
      payout: remoteData.payout ?? null,
      bankAccount: sanitizeBankSummary(remoteData.bankAccount),
    };
  }

  // 2. Without live backend data, never show dev fixtures or zeroed-out fake earnings.
  return {
    period,
    availability: 'UNAVAILABLE',
    unavailableReason: backendConfigured
      ? 'Unable to load earnings summary right now. Pull to refresh or retry.'
      : 'Live earnings and payout summaries will appear once connected to the Zisti earnings backend.',
    isDevPreview: false,
    dateRangeLabel,
    totalEarnings: null,
    completedDeliveries: null,
    previousPeriodDelta: null,
    breakdown: null,
    chartPoints: [],
    transactions: [],
    payout: null,
    bankAccount: null,
  };
}
