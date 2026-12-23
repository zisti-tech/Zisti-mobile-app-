import type { AssignmentStatus } from '../../repositories/partnerDispatchRepository';
import { AppError } from '../../types/errors';

export interface EarningCalculationComponents {
  basePay: number;
  distancePay: number;
  incentives: number;
  bonuses: number;
  adjustments: number;
  deductions: number;
  totalPayable: number;
}

export function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new AppError(400, 'INVALID_MONETARY_AMOUNT', 'Monetary amount must be finite.');
  }
  return Math.round(amount * 100);
}

export function fromPaise(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

export function sumPaiseAmounts(amounts: readonly number[]): number {
  const totalPaise = amounts.reduce((acc, amt) => acc + toPaise(amt), 0);
  return fromPaise(totalPaise);
}

/**
 * Calculates deterministic earning components in integer paise.
 * Only DELIVERED assignments are eligible for earnings.
 */
export function calculateEarningForAssignment(params: {
  status: AssignmentStatus;
  payoutAmount: number;
  components?: Partial<Omit<EarningCalculationComponents, 'totalPayable'>>;
}): EarningCalculationComponents {
  if (params.status !== 'DELIVERED') {
    throw new AppError(
      409,
      'EARNING_INELIGIBLE',
      'Earnings can only be created for DELIVERED assignments.',
    );
  }

  const basePaise = toPaise(
    params.components?.basePay !== undefined ? params.components.basePay : params.payoutAmount,
  );
  const distancePaise = toPaise(params.components?.distancePay ?? 0);
  const incentivesPaise = toPaise(params.components?.incentives ?? 0);
  const bonusesPaise = toPaise(params.components?.bonuses ?? 0);
  const adjustmentsPaise = toPaise(params.components?.adjustments ?? 0);
  const deductionsPaise = toPaise(params.components?.deductions ?? 0);

  if (
    basePaise < 0 ||
    distancePaise < 0 ||
    incentivesPaise < 0 ||
    bonusesPaise < 0 ||
    deductionsPaise < 0
  ) {
    throw new AppError(400, 'INVALID_MONETARY_AMOUNT', 'Earning components cannot be negative.');
  }

  const totalPaise =
    basePaise +
    distancePaise +
    incentivesPaise +
    bonusesPaise +
    adjustmentsPaise -
    deductionsPaise;

  if (totalPaise < 0) {
    throw new AppError(400, 'INVALID_MONETARY_AMOUNT', 'Total payable earnings cannot be negative.');
  }

  return {
    basePay: fromPaise(basePaise),
    distancePay: fromPaise(distancePaise),
    incentives: fromPaise(incentivesPaise),
    bonuses: fromPaise(bonusesPaise),
    adjustments: fromPaise(adjustmentsPaise),
    deductions: fromPaise(deductionsPaise),
    totalPayable: fromPaise(totalPaise),
  };
}
