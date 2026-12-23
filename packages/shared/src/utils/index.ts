import type { BillBreakdown, CartItem, Coupon, SelectedCustomisation } from '../types';

export const formatINR = (amount: number): string => {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
};

export const buildCartItemKey = (
  menuItemId: string,
  selectedCustomisations?: SelectedCustomisation[]
): string => {
  if (!selectedCustomisations || selectedCustomisations.length === 0) {
    return menuItemId;
  }
  const normalized = [...selectedCustomisations]
    .sort((a, b) => `${a.groupId}:${a.optionId}`.localeCompare(`${b.groupId}:${b.optionId}`))
    .map((c) => `${c.groupId}:${c.optionId}`)
    .join('|');
  return `${menuItemId}::${normalized}`;
};

export const getCartItemUnitPrice = (item: Pick<CartItem, 'menuItem' | 'selectedCustomisations'>): number => {
  const addonsTotal = (item.selectedCustomisations ?? []).reduce(
    (sum, c) => sum + Math.max(0, Number(c.additionalPrice) || 0),
    0
  );
  return item.menuItem.price + addonsTotal;
};

export const calculateBill = (
  items: CartItem[],
  coupon?: Coupon | null
): BillBreakdown => {
  const itemTotal = items.reduce(
    (sum, item) => sum + getCartItemUnitPrice(item) * item.quantity,
    0
  );

  let discount = 0;
  if (coupon && itemTotal >= coupon.minOrderValue) {
    if (coupon.flatDiscount) {
      discount = Math.round(coupon.flatDiscount);
    } else if (coupon.discountPercentage) {
      const calculated = Math.round((itemTotal * coupon.discountPercentage) / 100);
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
