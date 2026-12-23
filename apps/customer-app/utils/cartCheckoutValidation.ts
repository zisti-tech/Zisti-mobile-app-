import type { CartItem, Coupon } from '@zisti/shared';
import { isValidIndianMobile } from './authValidation';
import { isDishAvailable } from './restaurantMenu';

export type PaymentMethodType = 'UPI' | 'CARD' | 'COD' | 'WALLET';

export interface CustomerDeliveryAddress {
  id: string;
  label: 'Home' | 'Work' | 'Other';
  addressLine: string;
  city: string;
  pincode: string;
  contactPhone: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
}

export interface ExtendedCoupon extends Coupon {
  isActive?: boolean;
  expiresAt?: string;
}

export function isValidIndianPincode(pincode: string): boolean {
  return /^[1-9]\d{5}$/.test(pincode.trim());
}

export function validateDeliveryAddress(
  address: Partial<CustomerDeliveryAddress> | null | undefined
): { valid: boolean; errors: string[] } {
  if (!address) {
    return { valid: false, errors: ['Please select or add a delivery address.'] };
  }
  const errors: string[] = [];
  if (!address.addressLine || address.addressLine.trim().length < 5) {
    errors.push('Enter a complete street / flat / building address.');
  }
  if (!address.city || address.city.trim().length < 2) {
    errors.push('Enter a valid city name.');
  }
  if (!address.pincode || !isValidIndianPincode(address.pincode)) {
    errors.push('Enter a valid 6-digit Indian PIN code.');
  }
  if (!address.contactPhone || !isValidIndianMobile(address.contactPhone)) {
    errors.push('Enter a valid 10-digit Indian contact mobile number.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCouponForSubtotal(
  coupon: ExtendedCoupon,
  itemTotal: number,
  nowMs: number = Date.now()
): { valid: boolean; reason?: string } {
  if (coupon.isActive === false) {
    return { valid: false, reason: `Coupon ${coupon.code} is currently inactive.` };
  }
  if (coupon.expiresAt) {
    const exp = Date.parse(coupon.expiresAt);
    if (Number.isNaN(exp) || exp <= nowMs) {
      return { valid: false, reason: `Coupon ${coupon.code} has expired.` };
    }
  }
  if (itemTotal < coupon.minOrderValue) {
    const remaining = Math.ceil(coupon.minOrderValue - itemTotal);
    return {
      valid: false,
      reason: `Add items worth ₹${remaining} more to apply ${coupon.code}.`,
    };
  }
  return { valid: true };
}

export function getUnavailableCartItems(items: CartItem[]): CartItem[] {
  return items.filter((item) => !isDishAvailable(item.menuItem));
}

export function validatePaymentMethodSelection(params: {
  paymentMethod: PaymentMethodType;
  walletBalance: number;
  grandTotal: number;
  isGatewayConfigured: boolean;
}): { valid: boolean; code?: 'GATEWAY_NOT_CONFIGURED' | 'INSUFFICIENT_WALLET'; message?: string } {
  const { paymentMethod, walletBalance, grandTotal, isGatewayConfigured } = params;

  if ((paymentMethod === 'UPI' || paymentMethod === 'CARD') && !isGatewayConfigured) {
    return {
      valid: false,
      code: 'GATEWAY_NOT_CONFIGURED',
      message: `${paymentMethod === 'UPI' ? 'UPI' : 'Card'} payments are not yet configured. Please choose Cash on Delivery or Meal Pass Wallet.`,
    };
  }

  if (paymentMethod === 'WALLET' && walletBalance < grandTotal) {
    return {
      valid: false,
      code: 'INSUFFICIENT_WALLET',
      message: `Insufficient Meal Pass balance (₹${Math.floor(walletBalance)} available for ₹${Math.round(grandTotal)}).`,
    };
  }

  return { valid: true };
}
