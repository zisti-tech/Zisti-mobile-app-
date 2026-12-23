import type { Pool } from 'pg';
import type { EarningCalculationComponents } from '../modules/partnerEarnings/earningCalculator';

export type PayoutStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED';

export interface PartnerEarningRecord {
  id: string;
  partnerId: string;
  assignmentId: string;
  externalOrderId: string;
  pickupName: string;
  basePay: number;
  distancePay: number;
  incentives: number;
  bonuses: number;
  adjustments: number;
  deductions: number;
  totalPayable: number;
  payoutId: string | null;
  payoutStatus: PayoutStatus;
  earnedAt: Date;
}

export interface PartnerPayoutRecord {
  id: string;
  partnerId: string;
  amount: number;
  status: PayoutStatus;
  utrReference: string | null;
  initiatedAt: Date;
  settledAt: Date | null;
}

export interface PartnerBankSummaryRecord {
  bankName: string | null;
  bankAccountLast4: string | null;
  bankIfsc: string | null;
  bankVerificationStatus: 'UNCONFIGURED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export interface PartnerEarningsRepository {
  createEarningIdempotent(params: {
    partnerId: string;
    assignmentId: string;
    components: EarningCalculationComponents;
    earnedAt: Date;
  }): Promise<{ created: boolean; earningId: string | null }>;

  listEarningsByRange(
    partnerId: string,
    from: Date,
    to: Date,
  ): Promise<PartnerEarningRecord[]>;

  getEarningById(earningId: string): Promise<PartnerEarningRecord | null>;

  listPayouts(partnerId: string): Promise<PartnerPayoutRecord[]>;
  getPayoutById(payoutId: string): Promise<PartnerPayoutRecord | null>;
  getAvailableBalanceAmount(partnerId: string): Promise<number>;
  getBankSummary(partnerId: string): Promise<PartnerBankSummaryRecord | null>;
}

export class PgPartnerEarningsRepository implements PartnerEarningsRepository {
  constructor(private readonly pool: Pool) {}

  async createEarningIdempotent(params: {
    partnerId: string;
    assignmentId: string;
    components: EarningCalculationComponents;
    earnedAt: Date;
  }): Promise<{ created: boolean; earningId: string | null }> {
    const res = await this.pool.query<{ id: string }>(
      `INSERT INTO partner_earnings (
         partner_id, assignment_id, base_pay, distance_pay, incentives,
         bonuses, adjustments, deductions, total_payable, earned_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (assignment_id) DO NOTHING
       RETURNING id`,
      [
        params.partnerId,
        params.assignmentId,
        params.components.basePay,
        params.components.distancePay,
        params.components.incentives,
        params.components.bonuses,
        params.components.adjustments,
        params.components.deductions,
        params.components.totalPayable,
        params.earnedAt,
      ],
    );
    if (res.rows[0]) {
      return { created: true, earningId: res.rows[0].id };
    }
    return { created: false, earningId: null };
  }

  async listEarningsByRange(
    partnerId: string,
    from: Date,
    to: Date,
  ): Promise<PartnerEarningRecord[]> {
    const res = await this.pool.query(
      `SELECT e.*, da.external_order_id, da.pickup_name,
              COALESCE(p.status, 'PENDING') AS payout_status
       FROM partner_earnings e
       JOIN delivery_assignments da ON da.id = e.assignment_id
       LEFT JOIN partner_payouts p ON p.id = e.payout_id
       WHERE e.partner_id = $1
         AND e.earned_at >= $2
         AND e.earned_at <= $3
       ORDER BY e.earned_at DESC`,
      [partnerId, from, to],
    );
    return res.rows.map(mapEarningRow);
  }

  async getEarningById(earningId: string): Promise<PartnerEarningRecord | null> {
    const res = await this.pool.query(
      `SELECT e.*, da.external_order_id, da.pickup_name,
              COALESCE(p.status, 'PENDING') AS payout_status
       FROM partner_earnings e
       JOIN delivery_assignments da ON da.id = e.assignment_id
       LEFT JOIN partner_payouts p ON p.id = e.payout_id
       WHERE e.id = $1
       LIMIT 1`,
      [earningId],
    );
    return res.rows[0] ? mapEarningRow(res.rows[0]) : null;
  }

  async listPayouts(partnerId: string): Promise<PartnerPayoutRecord[]> {
    const res = await this.pool.query(
      `SELECT id, partner_id, amount, status, utr_reference, initiated_at, settled_at
       FROM partner_payouts
       WHERE partner_id = $1
       ORDER BY initiated_at DESC
       LIMIT 50`,
      [partnerId],
    );
    return res.rows.map(mapPayoutRow);
  }

  async getPayoutById(payoutId: string): Promise<PartnerPayoutRecord | null> {
    const res = await this.pool.query(
      `SELECT id, partner_id, amount, status, utr_reference, initiated_at, settled_at
       FROM partner_payouts
       WHERE id = $1
       LIMIT 1`,
      [payoutId],
    );
    return res.rows[0] ? mapPayoutRow(res.rows[0]) : null;
  }

  async getAvailableBalanceAmount(partnerId: string): Promise<number> {
    const res = await this.pool.query<{ total: string }>(
      `SELECT COALESCE(SUM(total_payable), 0)::text AS total
       FROM partner_earnings
       WHERE partner_id = $1 AND payout_id IS NULL`,
      [partnerId],
    );
    return Number(res.rows[0]?.total ?? 0);
  }

  async getBankSummary(partnerId: string): Promise<PartnerBankSummaryRecord | null> {
    const res = await this.pool.query(
      `SELECT bank_name, bank_account_last4, bank_ifsc, bank_verification_status
       FROM partners WHERE id = $1 LIMIT 1`,
      [partnerId],
    );
    const r = res.rows[0];
    if (!r) return null;
    return {
      bankName: r.bank_name ? String(r.bank_name) : null,
      bankAccountLast4: r.bank_account_last4 ? String(r.bank_account_last4) : null,
      bankIfsc: r.bank_ifsc ? String(r.bank_ifsc) : null,
      bankVerificationStatus: String(
        r.bank_verification_status || 'UNCONFIGURED',
      ) as PartnerBankSummaryRecord['bankVerificationStatus'],
    };
  }
}

function mapEarningRow(row: Record<string, unknown>): PartnerEarningRecord {
  return {
    id: String(row.id),
    partnerId: String(row.partner_id),
    assignmentId: String(row.assignment_id),
    externalOrderId: String(row.external_order_id),
    pickupName: String(row.pickup_name),
    basePay: Number(row.base_pay),
    distancePay: Number(row.distance_pay),
    incentives: Number(row.incentives),
    bonuses: Number(row.bonuses),
    adjustments: Number(row.adjustments),
    deductions: Number(row.deductions),
    totalPayable: Number(row.total_payable),
    payoutId: row.payout_id ? String(row.payout_id) : null,
    payoutStatus: String(row.payout_status || 'PENDING') as PayoutStatus,
    earnedAt: new Date(String(row.earned_at)),
  };
}

function mapPayoutRow(row: Record<string, unknown>): PartnerPayoutRecord {
  return {
    id: String(row.id),
    partnerId: String(row.partner_id),
    amount: Number(row.amount),
    status: String(row.status) as PayoutStatus,
    utrReference: row.utr_reference ? String(row.utr_reference) : null,
    initiatedAt: new Date(String(row.initiated_at)),
    settledAt: row.settled_at ? new Date(String(row.settled_at)) : null,
  };
}
