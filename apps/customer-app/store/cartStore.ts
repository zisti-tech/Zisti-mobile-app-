import { create } from 'zustand';
import { BillBreakdown, CartItem, Coupon, MenuItem, Restaurant } from '@zisti/shared';
import { calculateBill } from '@zisti/shared';

interface CartState {
  restaurant: Restaurant | null;
  items: CartItem[];
  appliedCoupon: Coupon | null;
  addItem: (menuItem: MenuItem, restaurant: Restaurant) => void;
  removeItem: (menuItemId: string) => void;
  updateQuantity: (menuItemId: string, quantity: number) => void;
  applyCoupon: (coupon: Coupon) => void;
  removeCoupon: () => void;
  clearCart: () => void;
  getBill: () => BillBreakdown;
  getItemQuantity: (menuItemId: string) => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  restaurant: null,
  items: [],
  appliedCoupon: null,

  addItem: (menuItem: MenuItem, restaurant: Restaurant) => {
    const { items, restaurant: currentRest } = get();

    // If adding from a different restaurant, reset or handle
    if (currentRest && currentRest.id !== restaurant.id) {
      set({
        restaurant,
        items: [{ restaurantId: restaurant.id, restaurantName: restaurant.name, menuItem, quantity: 1 }],
      });
      return;
    }

    const existingIndex = items.findIndex((i) => i.menuItem.id === menuItem.id);
    if (existingIndex > -1) {
      const updated = [...items];
      updated[existingIndex].quantity += 1;
      set({ items: updated, restaurant });
    } else {
      set({
        restaurant,
        items: [
          ...items,
          { restaurantId: restaurant.id, restaurantName: restaurant.name, menuItem, quantity: 1 },
        ],
      });
    }
  },

  removeItem: (menuItemId: string) => {
    const { items } = get();
    const existingIndex = items.findIndex((i) => i.menuItem.id === menuItemId);
    if (existingIndex > -1) {
      const updated = [...items];
      if (updated[existingIndex].quantity > 1) {
        updated[existingIndex].quantity -= 1;
        set({ items: updated });
      } else {
        const filtered = items.filter((i) => i.menuItem.id !== menuItemId);
        set({
          items: filtered,
          restaurant: filtered.length === 0 ? null : get().restaurant,
        });
      }
    }
  },

  updateQuantity: (menuItemId: string, quantity: number) => {
    const { items } = get();
    if (quantity <= 0) {
      const filtered = items.filter((i) => i.menuItem.id !== menuItemId);
      set({
        items: filtered,
        restaurant: filtered.length === 0 ? null : get().restaurant,
      });
    } else {
      const updated = items.map((i) =>
        i.menuItem.id === menuItemId ? { ...i, quantity } : i
      );
      set({ items: updated });
    }
  },

  applyCoupon: (coupon: Coupon) => {
    set({ appliedCoupon: coupon });
  },

  removeCoupon: () => {
    set({ appliedCoupon: null });
  },

  clearCart: () => {
    set({ items: [], restaurant: null, appliedCoupon: null });
  },

  getBill: () => {
    const { items, appliedCoupon } = get();
    return calculateBill(items, appliedCoupon);
  },

  getItemQuantity: (menuItemId: string) => {
    const item = get().items.find((i) => i.menuItem.id === menuItemId);
    return item ? item.quantity : 0;
  },
}));
