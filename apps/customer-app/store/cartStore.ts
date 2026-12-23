import { create } from 'zustand';
import {
  BillBreakdown,
  CartItem,
  Coupon,
  MenuItem,
  Restaurant,
  SelectedCustomisation,
  buildCartItemKey,
  calculateBill,
} from '@zisti/shared';
import { isDishAvailable } from '../utils/restaurantMenu';

export interface AddCartItemOptions {
  quantity?: number;
  selectedCustomisations?: SelectedCustomisation[];
}

interface CartState {
  restaurant: Restaurant | null;
  items: CartItem[];
  appliedCoupon: Coupon | null;
  addItem: (menuItem: MenuItem, restaurant: Restaurant, options?: AddCartItemOptions) => void;
  removeItem: (itemKeyOrMenuItemId: string) => void;
  removeCartItem: (itemKeyOrMenuItemId: string) => void;
  updateQuantity: (itemKeyOrMenuItemId: string, quantity: number) => void;
  applyCoupon: (coupon: Coupon) => void;
  removeCoupon: () => void;
  clearCart: () => void;
  getBill: () => BillBreakdown;
  getItemQuantity: (menuItemId: string) => number;
}

function getItemKey(item: CartItem): string {
  return item.cartItemKey || buildCartItemKey(item.menuItem.id, item.selectedCustomisations);
}

export const useCartStore = create<CartState>((set, get) => ({
  restaurant: null,
  items: [],
  appliedCoupon: null,

  addItem: (menuItem: MenuItem, restaurant: Restaurant, options?: AddCartItemOptions) => {
    if (!isDishAvailable(menuItem)) return;

    const addQty = Math.max(1, Math.floor(options?.quantity ?? 1));
    const selectedCustomisations = options?.selectedCustomisations?.length
      ? options.selectedCustomisations
      : undefined;
    const itemKey = buildCartItemKey(menuItem.id, selectedCustomisations);

    const { items, restaurant: currentRest } = get();

    // Reset cart when adding from a different restaurant
    if (currentRest && currentRest.id !== restaurant.id) {
      set({
        restaurant,
        appliedCoupon: null,
        items: [
          {
            cartItemKey: itemKey,
            restaurantId: restaurant.id,
            restaurantName: restaurant.name,
            menuItem,
            quantity: addQty,
            selectedCustomisations,
          },
        ],
      });
      return;
    }

    const existingIndex = items.findIndex((i) => getItemKey(i) === itemKey);
    if (existingIndex > -1) {
      const updated = items.map((item, idx) =>
        idx === existingIndex ? { ...item, quantity: item.quantity + addQty } : item
      );
      set({ items: updated, restaurant });
    } else {
      set({
        restaurant,
        items: [
          ...items,
          {
            cartItemKey: itemKey,
            restaurantId: restaurant.id,
            restaurantName: restaurant.name,
            menuItem,
            quantity: addQty,
            selectedCustomisations,
          },
        ],
      });
    }
  },

  removeItem: (itemKeyOrMenuItemId: string) => {
    const { items } = get();
    let existingIndex = items.findIndex((i) => getItemKey(i) === itemKeyOrMenuItemId);
    if (existingIndex === -1) {
      // Fall back to last matching menuItem.id so menu cards can decrement cleanly
      for (let i = items.length - 1; i >= 0; i--) {
        if (items[i].menuItem.id === itemKeyOrMenuItemId) {
          existingIndex = i;
          break;
        }
      }
    }
    if (existingIndex === -1) return;

    const target = items[existingIndex];
    if (target.quantity > 1) {
      const updated = items.map((item, idx) =>
        idx === existingIndex ? { ...item, quantity: item.quantity - 1 } : item
      );
      set({ items: updated });
    } else {
      const filtered = items.filter((_, idx) => idx !== existingIndex);
      set({
        items: filtered,
        restaurant: filtered.length === 0 ? null : get().restaurant,
      });
    }
  },

  removeCartItem: (itemKeyOrMenuItemId: string) => {
    const { items } = get();
    const filtered = items.filter(
      (i) => getItemKey(i) !== itemKeyOrMenuItemId && i.menuItem.id !== itemKeyOrMenuItemId
    );
    set({
      items: filtered,
      restaurant: filtered.length === 0 ? null : get().restaurant,
      appliedCoupon: filtered.length === 0 ? null : get().appliedCoupon,
    });
  },

  updateQuantity: (itemKeyOrMenuItemId: string, quantity: number) => {
    const { items } = get();
    let targetIndex = items.findIndex((i) => getItemKey(i) === itemKeyOrMenuItemId);
    if (targetIndex === -1) {
      targetIndex = items.findIndex((i) => i.menuItem.id === itemKeyOrMenuItemId);
    }
    if (targetIndex === -1) return;

    if (quantity <= 0) {
      const filtered = items.filter((_, idx) => idx !== targetIndex);
      set({
        items: filtered,
        restaurant: filtered.length === 0 ? null : get().restaurant,
      });
    } else {
      const updated = items.map((item, idx) =>
        idx === targetIndex ? { ...item, quantity } : item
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
    return get()
      .items.filter((i) => i.menuItem.id === menuItemId)
      .reduce((sum, item) => sum + item.quantity, 0);
  },
}));
