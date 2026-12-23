import type { Coupon } from '@zisti/shared';
import { getCustomerApiUrl } from '../utils/apiConfig';
import { customerApiRequest } from './apiClient';

export interface CloudCouponRecord {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number | null;
  expiresAt?: string | null;
}

export function mapCloudCouponToCoupon(raw: CloudCouponRecord): Coupon {
  const isPercent = raw.discountType.toUpperCase() === 'PERCENT';
  const title = isPercent
    ? `${raw.discountValue}% OFF${raw.maxDiscount ? ` up to ₹${raw.maxDiscount}` : ''}`
    : `Flat ₹${raw.discountValue} OFF`;

  return {
    code: raw.code,
    title,
    description: `Min order ₹${raw.minOrderValue}`,
    discountPercentage: isPercent ? raw.discountValue : undefined,
    flatDiscount: !isPercent ? raw.discountValue : undefined,
    maxDiscount: raw.maxDiscount ?? undefined,
    minOrderValue: raw.minOrderValue,
  };
}

export type CouponValidateResult =
  | { ok: true; code: string; discountAmount: number; kind?: string }
  | { ok: false; code: string; message: string };

export const couponService = {
  async fetchActiveCoupons(): Promise<
    { ok: true; coupons: Coupon[] } | { ok: false; code: string; message: string }
  > {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Coupon service is not configured yet.',
      };
    }
    const res = await customerApiRequest<CloudCouponRecord[]>('/coupons');
    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }
    const list = Array.isArray(res.data) ? res.data : [];
    return { ok: true, coupons: list.map(mapCloudCouponToCoupon) };
  },

  async validateCoupon(params: {
    code: string;
    cartSubtotal: number;
  }): Promise<CouponValidateResult> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Coupon validation service is not configured yet.',
      };
    }
    const res = await customerApiRequest<{
      valid?: boolean;
      code?: string;
      kind?: string;
      discountAmount?: number;
    }>('/coupons/validate', {
      method: 'POST',
      auth: true,
      body: {
        code: params.code.trim().toUpperCase(),
        cartSubtotal: params.cartSubtotal,
      },
    });
    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }
    return {
      ok: true,
      code: res.data.code || params.code.trim().toUpperCase(),
      discountAmount: Number(res.data.discountAmount) || 0,
      kind: res.data.kind,
    };
  },
};
