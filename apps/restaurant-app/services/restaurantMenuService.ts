import type { MenuItem } from '@zisti/shared';
import {
  requestRestaurantAuthApi,
  type RestaurantAuthResult,
} from './restaurantAuthService';

export interface CloudDishRecord {
  id: string;
  name?: string | null;
  description?: string | null;
  price?: number | null;
  category?: string | null;
  image?: string | null;
  imageUrl?: string | null;
  isVeg?: boolean | null;
  inStock?: boolean | null;
  isAvailable?: boolean | null;
  rating?: number | null;
}

export interface CreateDishPayload {
  name: string;
  description: string;
  price: number;
  category: string;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl?: string;
}

export function isValidDishImageUrl(url?: string | null): boolean {
  if (!url || !url.trim()) return true;
  return /^https?:\/\/.+/i.test(url.trim());
}

export function mapCloudDishToMenuItem(raw: CloudDishRecord): MenuItem {
  const isAvailable =
    typeof raw.inStock === 'boolean'
      ? raw.inStock
      : typeof raw.isAvailable === 'boolean'
      ? raw.isAvailable
      : true;

  return {
    id: raw.id,
    name: raw.name?.trim() || 'Untitled Dish',
    description: raw.description?.trim() || '',
    price: Number(raw.price ?? 0),
    isVeg: typeof raw.isVeg === 'boolean' ? raw.isVeg : true,
    rating: Number(raw.rating ?? 0),
    imageUrl: raw.image || raw.imageUrl || '',
    category: raw.category?.trim() || 'Recommended',
    isAvailable,
  };
}

export const restaurantMenuService = {
  async fetchMyMenu(
    accessToken: string,
  ): Promise<RestaurantAuthResult<MenuItem[]>> {
    const res = await requestRestaurantAuthApi<Record<string, unknown>>(
      '/restaurants/my-restaurant',
      {
        method: 'GET',
        accessToken,
      },
    );

    if (!res.ok) return res;

    const container =
      res.data.restaurant && typeof res.data.restaurant === 'object'
        ? (res.data.restaurant as Record<string, unknown>)
        : res.data;

    const rawList = Array.isArray(container.dishes)
      ? container.dishes
      : Array.isArray(container.menu)
      ? container.menu
      : Array.isArray(container.menuItems)
      ? container.menuItems
      : [];

    return {
      ok: true,
      data: (rawList as CloudDishRecord[]).map(mapCloudDishToMenuItem),
    };
  },

  async createDish(
    accessToken: string,
    input: CreateDishPayload,
  ): Promise<RestaurantAuthResult<MenuItem>> {
    const trimmedName = input.name.trim();
    if (!trimmedName || !Number.isFinite(input.price) || input.price <= 0) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Dish name and a valid price greater than 0 are required.',
      };
    }

    if (!isValidDishImageUrl(input.imageUrl)) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Image URL must start with http:// or https://.',
      };
    }

    const body: Record<string, unknown> = {
      name: trimmedName,
      description: input.description.trim(),
      price: Math.round(input.price),
      category: input.category.trim() || 'Recommended',
      isVeg: input.isVeg,
      inStock: input.isAvailable,
    };
    if (input.imageUrl?.trim()) {
      body.image = input.imageUrl.trim();
    }

    const res = await requestRestaurantAuthApi<
      CloudDishRecord | { dish?: CloudDishRecord }
    >('/restaurants/dishes', {
      method: 'POST',
      accessToken,
      body,
    });

    if (!res.ok) return res;

    const raw =
      res.data && typeof res.data === 'object' && 'dish' in res.data && res.data.dish
        ? res.data.dish
        : (res.data as CloudDishRecord);

    if (!raw || !raw.id) {
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Server did not return created dish details.',
      };
    }

    return { ok: true, data: mapCloudDishToMenuItem(raw) };
  },

  async updateDish(
    accessToken: string,
    dishId: string,
    updates: Partial<MenuItem>,
  ): Promise<RestaurantAuthResult<MenuItem>> {
    if (updates.imageUrl !== undefined && !isValidDishImageUrl(updates.imageUrl)) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Image URL must start with http:// or https://.',
      };
    }

    const body: Record<string, unknown> = {};
    if (updates.name !== undefined) body.name = updates.name.trim();
    if (updates.description !== undefined) {
      body.description = updates.description.trim();
    }
    if (updates.price !== undefined) body.price = Math.round(updates.price);
    if (updates.category !== undefined) {
      body.category = updates.category.trim() || 'Recommended';
    }
    if (updates.isVeg !== undefined) body.isVeg = updates.isVeg;
    if (updates.isAvailable !== undefined) body.inStock = updates.isAvailable;
    if (updates.imageUrl !== undefined) {
      body.image = updates.imageUrl.trim();
    }

    const res = await requestRestaurantAuthApi<
      CloudDishRecord | { dish?: CloudDishRecord }
    >(`/restaurants/dishes/${encodeURIComponent(dishId)}`, {
      method: 'PATCH',
      accessToken,
      body,
    });

    if (!res.ok) return res;

    const raw =
      res.data && typeof res.data === 'object' && 'dish' in res.data && res.data.dish
        ? res.data.dish
        : (res.data as CloudDishRecord);

    if (!raw || !raw.id) {
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Server did not return updated dish details.',
      };
    }

    return { ok: true, data: mapCloudDishToMenuItem(raw) };
  },

  async deleteDish(
    accessToken: string,
    dishId: string,
  ): Promise<RestaurantAuthResult<{ deletedId: string }>> {
    const res = await requestRestaurantAuthApi<Record<string, unknown>>(
      `/restaurants/dishes/${encodeURIComponent(dishId)}`,
      {
        method: 'DELETE',
        accessToken,
      },
    );

    if (!res.ok) return res;

    return { ok: true, data: { deletedId: dishId } };
  },
};
