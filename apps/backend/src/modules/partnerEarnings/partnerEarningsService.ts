import type {
  PartnerEarningRecord,
  PartnerEarningsRepository,
} from '../../repositories/partnerEarningsRepository';
import { AppError } from '../../types/errors';
import { maskBankAccountFromLast4 } from '../../utils/bankCrypto';
import { sumPaiseAmounts } from './earningCalculator';

export type EarningsPeriod = 'TODAY' | 'WEEK' | 'MONTH';

export function resolvePeriodRange(
  period: EarningsPeriod,
  now: Date = new Date(),
): { from: Date; to: Date; dateRangeLabel: string } {
  const formatter = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
  });

  if (period === 'TODAY') {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    return {
      from,
      to: now,
      dateRangeLabel: `Today, ${formatter.format(now)}`,
    };
  }

  if (period === 'WEEK') {
    const from = new Date(now);
    const day = from.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    from.setDate(from.getDate() - diffToMonday);
    from.setHours(0, 0, 0, 0);
    return {
      from,
      to: now,
      dateRangeLabel: `${formatter.format(from)} – ${formatter.format(now)}`,
    };
  }

  const from = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  return {
    from,
    to: now,
    dateRangeLabel: `${formatter.format(from)} – ${formatter.format(now)}`,
  };
}

function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTime(d: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function aggregateEarnings(records: PartnerEarningRecord[]) {
  if (records.length === 0) {
    return {
      totalEarnings: 0,
      completedDeliveries: 0,
      breakdown: null,
      dailySeries: [],
      transactions: [],
    };
  }

  const totalEarnings = sumPaiseAmounts(records.map((r) => r.totalPayable));
  const basePay = sumPaiseAmounts(records.map((r) => r.basePay));
  const distancePay = sumPaiseAmounts(records.map((r) => r.distancePay));
  const incentives = sumPaiseAmounts(records.map((r) => r.incentives));
  const bonuses = sumPaiseAmounts(records.map((r) => r.bonuses));
  const adjustments = sumPaiseAmounts(records.map((r) => r.adjustments));
  const deductions = sumPaiseAmounts(records.map((r) => r.deductions));

  const dayMap = new Map<string, { label: string; amounts: number[]; deliveries: number }>();
  const dayFormatter = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });

  for (const r of records) {
    const key = formatDateKey(r.earnedAt);
    const entry = dayMap.get(key) ?? {
      label: dayFormatter.format(r.earnedAt),
      amounts: [],
      deliveries: 0,
    };
    entry.amounts.push(r.totalPayable);
    entry.deliveries += 1;
    dayMap.set(key, entry);
  }

  const dailySeries = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, entry]) => ({
      dateKey,
      label: entry.label,
      amount: sumPaiseAmounts(entry.amounts),
      deliveries: entry.deliveries,
    }));

  const seenOrders = new Set<string>();
  const transactions = [];
  for (const r of records) {
    if (seenOrders.has(r.externalOrderId)) continue;
    seenOrders.add(r.externalOrderId);

    transactions.push({
      orderId: r.externalOrderId.startsWith('#') ? r.externalOrderId : `#${r.externalOrderId}`,
      restaurantOrReference: r.pickupName,
      date: formatDateKey(r.earnedAt),
      time: formatTime(r.earnedAt),
      deliveryPayment: r.basePay,
      ...(r.incentives > 0 ? { incentive: r.incentives } : {}),
      finalAmount: r.totalPayable,
      status: 'COMPLETED' as const,
      paymentStatus: r.payoutStatus,
    });
  }

  return {
    totalEarnings,
    completedDeliveries: records.length,
    breakdown: {
      basePay,
      distancePay,
      incentives,
      bonuses,
      adjustments,
      deductions,
      totalPayable: totalEarnings,
    },
    dailySeries,
    transactions,
  };
}

export class PartnerEarningsService {
  constructor(
    private readonly repo: PartnerEarningsRepository,
    private readonly nowProvider: () => number = () => Date.now(),
  ) {}

  async getEarningsDashboard(params: { partnerId: string; period: EarningsPeriod }) {
    const now = new Date(this.nowProvider());
    const { from, to, dateRangeLabel } = resolvePeriodRange(params.period, now);

    const [records, payoutSummary] = await Promise.all([
      this.repo.listEarningsByRange(params.partnerId, from, to),
      this.getPayoutSummary(params.partnerId),
    ]);

    const aggregated = aggregateEarnings(records);
    return {
      period: params.period,
      dateRangeLabel,
      totalEarnings: aggregated.totalEarnings,
      completedDeliveries: aggregated.completedDeliveries,
      previousPeriodDelta: null,
      breakdown: aggregated.breakdown,
      dailySeries: aggregated.dailySeries,
      transactions: aggregated.transactions,
      payout: payoutSummary.payout,
      bankAccount: payoutSummary.bankAccount,
    };
  }

  async getEarningsSummary(params: { partnerId: string; period: EarningsPeriod }) {
    const now = new Date(this.nowProvider());
    const { from, to, dateRangeLabel } = resolvePeriodRange(params.period, now);
    const records = await this.repo.listEarningsByRange(params.partnerId, from, to);
    const aggregated = aggregateEarnings(records);
    return {
      period: params.period,
      dateRangeLabel,
      totalEarnings: aggregated.totalEarnings,
      completedDeliveries: aggregated.completedDeliveries,
      breakdown: aggregated.breakdown,
    };
  }

  async getEarningsHistory(params: { partnerId: string; period: EarningsPeriod }) {
    const now = new Date(this.nowProvider());
    const { from, to } = resolvePeriodRange(params.period, now);
    const records = await this.repo.listEarningsByRange(params.partnerId, from, to);
    const aggregated = aggregateEarnings(records);
    return { transactions: aggregated.transactions };
  }

  async getEarningById(params: { partnerId: string; earningId: string }) {
    const record = await this.repo.getEarningById(params.earningId);
    if (!record) {
      throw new AppError(404, 'EARNING_NOT_FOUND', 'Earning record not found.');
    }
    if (record.partnerId !== params.partnerId) {
      throw new AppError(403, 'FORBIDDEN', 'You are not authorized to view this earning.');
    }
    return { earning: record };
  }

  async getPayoutSummary(partnerId: string) {
    const [payouts, availableBalance, bank] = await Promise.all([
      this.repo.listPayouts(partnerId),
      this.repo.getAvailableBalanceAmount(partnerId),
      this.repo.getBankSummary(partnerId),
    ]);

    const pendingAmount = sumPaiseAmounts(
      payouts
        .filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING')
        .map((p) => p.amount),
    );
    const lastPaid = payouts.find((p) => p.status === 'PAID') ?? null;

    return {
      payout: {
        availableBalance,
        pendingAmount,
        lastCompletedPayout: lastPaid
          ? {
              amount: lastPaid.amount,
              date: formatDateKey(lastPaid.settledAt ?? lastPaid.initiatedAt),
              status: lastPaid.status,
            }
          : undefined,
        history: payouts.map((p) => ({
          id: p.id,
          date: formatDateKey(p.initiatedAt),
          amount: p.amount,
          status: p.status,
          ...(p.utrReference ? { reference: p.utrReference } : {}),
        })),
      },
      bankAccount:
        bank?.bankName && bank?.bankAccountLast4
          ? {
              bankName: bank.bankName,
              maskedAccountNumber: maskBankAccountFromLast4(bank.bankAccountLast4),
              ...(bank.bankIfsc ? { ifscCode: bank.bankIfsc } : {}),
              verificationStatus: bank.bankVerificationStatus,
            }
          : null,
    };
  }

  async listPayouts(partnerId: string) {
    const payouts = await this.repo.listPayouts(partnerId);
    return {
      payouts: payouts.map((p) => ({
        id: p.id,
        date: formatDateKey(p.initiatedAt),
        amount: p.amount,
        status: p.status,
        ...(p.utrReference ? { reference: p.utrReference } : {}),
        settledAt: p.settledAt?.toISOString() ?? null,
      })),
    };
  }

  async getPayoutById(params: { partnerId: string; payoutId: string }) {
    const payout = await this.repo.getPayoutById(params.payoutId);
    if (!payout) {
      throw new AppError(404, 'PAYOUT_NOT_FOUND', 'Payout record not found.');
    }
    if (payout.partnerId !== params.partnerId) {
      throw new AppError(403, 'FORBIDDEN', 'You are not authorized to view this payout.');
    }
    return {
      payout: {
        id: payout.id,
        amount: payout.amount,
        status: payout.status,
        utrReference: payout.utrReference,
        initiatedAt: payout.initiatedAt.toISOString(),
        settledAt: payout.settledAt?.toISOString() ?? null,
      },
    };
  }
}
