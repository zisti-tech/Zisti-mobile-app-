import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBill, formatINR } from '../src/utils/index.ts';
import type { CartItem, Coupon } from '../src/types/index.ts';

function makeItem(id: string, name: string, price: number, quantity = 1): CartItem {
  return {
    restaurantId: 'rest-1',
    restaurantName: 'Spice Villa',
    quantity,
    menuItem: {
      id,
      name,
      description: '',
      price,
      isVeg: true,
      imageUrl: '',
      category: 'Recommended',
      isAvailable: true,
    },
  };
}

test('Garlic Naan ₹49 reconciles itemTotal + deliveryFee + platformFee + 5% GST = ₹86', () => {
  const bill = calculateBill([makeItem('item-103', 'Garlic Naan', 49, 1)]);

  assert.equal(bill.itemTotal, 49);
  assert.equal(bill.discount, 0);
  assert.equal(bill.deliveryFee, 30);
  assert.equal(bill.platformFee, 5);
  assert.equal(bill.taxes, 2); // Math.round(49 * 0.05) = 2
  assert.equal(
    bill.grandTotal,
    bill.itemTotal - bill.discount + bill.deliveryFee + bill.platformFee + bill.taxes
  );
  assert.equal(bill.grandTotal, 86);
  assert.equal(formatINR(bill.grandTotal), '₹86');
});

test('Quantity increase updates subtotal, GST, and grandTotal consistently', () => {
  const bill = calculateBill([makeItem('item-103', 'Garlic Naan', 49, 2)]);

  assert.equal(bill.itemTotal, 98);
  assert.equal(bill.deliveryFee, 30);
  assert.equal(bill.platformFee, 5);
  assert.equal(bill.taxes, 5); // Math.round(98 * 0.05) = 5
  assert.equal(bill.grandTotal, 138);
});

test('Free delivery applies strictly above ₹199 and components sum to grandTotal', () => {
  const bill = calculateBill([makeItem('item-102', 'Paneer Butter Masala', 249, 1)]);

  assert.equal(bill.itemTotal, 249);
  assert.equal(bill.deliveryFee, 0);
  assert.equal(bill.platformFee, 5);
  assert.equal(bill.taxes, 12); // Math.round(249 * 0.05) = 12
  assert.equal(bill.grandTotal, 266);
});

test('Percentage coupon rounds to whole rupee so displayed lines reconcile exactly', () => {
  const coupon: Coupon = {
    code: 'ZISTI50',
    title: '50% OFF up to ₹150',
    description: '',
    discountPercentage: 50,
    maxDiscount: 150,
    minOrderValue: 199,
  };

  // Below minOrderValue: no discount
  const belowMin = calculateBill([makeItem('item-103', 'Garlic Naan', 49, 1)], coupon);
  assert.equal(belowMin.discount, 0);
  assert.equal(belowMin.grandTotal, 86);

  // Above minOrderValue: 50% of 249 = 124.5 -> rounded 125, capped <= 150
  const aboveMin = calculateBill([makeItem('item-102', 'Paneer Butter Masala', 249, 1)], coupon);
  assert.equal(aboveMin.discount, 125);
  assert.equal(
    aboveMin.grandTotal,
    aboveMin.itemTotal - aboveMin.discount + aboveMin.deliveryFee + aboveMin.platformFee + aboveMin.taxes
  );
  assert.equal(aboveMin.grandTotal, 141);
});

test('Flat discount and empty cart clamp safely at ₹0', () => {
  const empty = calculateBill([]);
  assert.deepEqual(empty, {
    itemTotal: 0,
    discount: 0,
    deliveryFee: 0,
    platformFee: 0,
    taxes: 0,
    grandTotal: 0,
  });

  const rewardCoupon: Coupon = {
    code: 'ZISTI-TEST1',
    title: 'Flat ₹100 OFF',
    description: '',
    flatDiscount: 100,
    minOrderValue: 0,
  };
  const covered = calculateBill([makeItem('item-103', 'Garlic Naan', 49, 1)], rewardCoupon);
  assert.equal(covered.grandTotal, 0);
});
