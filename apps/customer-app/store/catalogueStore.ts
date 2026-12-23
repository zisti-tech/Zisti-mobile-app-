import { create } from 'zustand';
import type { Restaurant } from '@zisti/shared';
import { catalogueService } from '../services/catalogueService';

interface CatalogueState {
  restaurants: Restaurant[];
  restaurantsById: Record<string, Restaurant>;
  isLoading: boolean;
  error: string | null;
  hasLoaded: boolean;
  loadRestaurants: (force?: boolean) => Promise<void>;
  loadRestaurantById: (id: string, force?: boolean) => Promise<Restaurant | null>;
}

export const useCatalogueStore = create<CatalogueState>((set, get) => ({
  restaurants: [],
  restaurantsById: {},
  isLoading: false,
  error: null,
  hasLoaded: false,

  loadRestaurants: async (force = false) => {
    if (get().isLoading) return;
    if (!force && get().hasLoaded && get().restaurants.length > 0) return;

    set({ isLoading: true, error: null });
    const res = await catalogueService.fetchRestaurants({ limit: 50 });
    if (!res.ok) {
      set({ isLoading: false, error: res.message, hasLoaded: true });
      return;
    }

    const byId: Record<string, Restaurant> = { ...get().restaurantsById };
    for (const r of res.data) {
      byId[r.id] = r;
    }

    set({
      restaurants: res.data,
      restaurantsById: byId,
      isLoading: false,
      error: null,
      hasLoaded: true,
    });
  },

  loadRestaurantById: async (id: string, force = false) => {
    if (!id) return null;
    const cached = get().restaurantsById[id];
    if (cached && !force) return cached;

    set({ isLoading: true, error: null });
    const res = await catalogueService.fetchRestaurantById(id);
    if (!res.ok) {
      set({ isLoading: false, error: res.message });
      return null;
    }

    set((state) => ({
      restaurantsById: { ...state.restaurantsById, [id]: res.data },
      isLoading: false,
      error: null,
    }));
    return res.data;
  },
}));
