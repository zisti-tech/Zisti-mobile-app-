import { BillBreakdown, CartItem, Coupon } from '../types';

export const formatINR = (amount: number): string => {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
};

export const calculateBill = (
  items: CartItem[],
  coupon?: Coupon | null
): BillBreakdown => {
  const itemTotal = items.reduce(
    (sum, item) => sum + item.menuItem.price * item.quantity,
    0
  );

  let discount = 0;
  if (coupon && itemTotal >= coupon.minOrderValue) {
    if (coupon.flatDiscount) {
      discount = coupon.flatDiscount;
    } else if (coupon.discountPercentage) {
      const calculated = (itemTotal * coupon.discountPercentage) / 100;
      discount = coupon.maxDiscount ? Math.min(calculated, coupon.maxDiscount) : calculated;
    }
  }

  const deliveryFee = itemTotal > 0 ? (itemTotal > 199 ? 0 : 30) : 0;
  const platformFee = itemTotal > 0 ? 5 : 0;
  const taxes = itemTotal > 0 ? Math.round(itemTotal * 0.05) : 0; // 5% GST

  const grandTotal = Math.max(0, itemTotal - discount + deliveryFee + platformFee + taxes);

  return {
    itemTotal,
    discount,
    deliveryFee,
    platformFee,
    taxes,
    grandTotal,
  };
};

export const calculateDistanceKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c;
  return Math.round(d * 10) / 10;
};
