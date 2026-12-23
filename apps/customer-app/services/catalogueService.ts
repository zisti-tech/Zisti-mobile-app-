import { MOCK_RESTAURANTS, type Restaurant } from '@zisti/shared';
import { getCustomerApiUrl } from '../utils/apiConfig';
import {
  type CloudRestaurantRecord,
  mapCloudRestaurantToRestaurant,
} from '../utils/catalogueAdapters';
import { customerApiRequest } from './apiClient';

export type CatalogueResult<T> =
  | { ok: true; data: T; source: 'API' | 'DEV_MOCK' }
  | { ok: false; code: string; message: string };

function isDevRuntime(): boolean {
  const devFlag = (globalThis as { __DEV__?: boolean }).__DEV__;
  if (typeof devFlag === 'boolean') return devFlag;
  return process.env.NODE_ENV !== 'production';
}

export const catalogueService = {
  async fetchRestaurants(params?: {
    search?: string;
    category?: string;
    page?: number;
    limit?: number;
  }): Promise<CatalogueResult<Restaurant[]>> {
    const baseUrl = getCustomerApiUrl();
    if (!baseUrl) {
      if (isDevRuntime()) {
        return { ok: true, data: MOCK_RESTAURANTS, source: 'DEV_MOCK' };
      }
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Restaurant catalogue service is not configured yet.',
      };
    }

    const qs = new URLSearchParams();
    if (params?.search?.trim()) qs.set('search', params.search.trim());
    if (params?.category?.trim()) qs.set('category', params.category.trim());
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const queryStr = qs.toString();
    const path = queryStr ? `/restaurants?${queryStr}` : '/restaurants';

    const res = await customerApiRequest<
      { data?: CloudRestaurantRecord[] } | CloudRestaurantRecord[]
    >(path);

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    const list = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.data)
      ? res.data.data
      : [];

    return {
      ok: true,
      data: list.map(mapCloudRestaurantToRestaurant),
      source: 'API',
    };
  },

  async fetchRestaurantById(
    restaurantId: string,
  ): Promise<CatalogueResult<Restaurant>> {
    const baseUrl = getCustomerApiUrl();
    if (!baseUrl) {
      if (isDevRuntime()) {
        const found = MOCK_RESTAURANTS.find((r) => r.id === restaurantId);
        if (found) return { ok: true, data: found, source: 'DEV_MOCK' };
        return { ok: false, code: 'NOT_FOUND', message: 'Restaurant not found.' };
      }
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Restaurant catalogue service is not configured yet.',
      };
    }

    const res = await customerApiRequest<CloudRestaurantRecord>(
      `/restaurants/${encodeURIComponent(restaurantId)}`,
    );

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    return {
      ok: true,
      data: mapCloudRestaurantToRestaurant(res.data),
      source: 'API',
    };
  },
};
