import type { RestaurantPartnerProfile } from '@zisti/shared';
import {
  requestRestaurantAuthApi,
  type RestaurantAuthResult,
} from './restaurantAuthService';

export interface CloudRestaurantProfileRecord {
  id: string;
  name?: string | null;
  ownerName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  area?: string | null;
  city?: string | null;
  cuisine?: string | null;
  cuisines?: string[] | null;
  category?: string | null;
  rating?: number | null;
  ratingCount?: string | number | null;
  isOpen?: boolean | null;
  isOnline?: boolean | null;
  prepTimeMins?: number | null;
  openingHours?: string | null;
  closingHours?: string | null;
  busyMode?: boolean | null;
  autoAcceptOrders?: boolean | null;
  soundAlertsEnabled?: boolean | null;
  image?: string | null;
  avatarUrl?: string | null;
}

export function mapCloudRestaurantToPartnerProfile(
  raw: CloudRestaurantProfileRecord,
  fallback?: Partial<RestaurantPartnerProfile>,
): RestaurantPartnerProfile {
  return {
    id: raw.id,
    name: raw.name?.trim() || fallback?.name || 'Restaurant',
    ownerName: raw.ownerName?.trim() || fallback?.ownerName || '',
    phone: raw.phone?.trim() || fallback?.phone || '',
    email: raw.email?.trim() || fallback?.email || '',
    area: raw.area?.trim() || raw.address?.trim() || fallback?.area || '',
    city: raw.city?.trim() || fallback?.city || '',
    cuisines: Array.isArray(raw.cuisines)
      ? raw.cuisines.map(String)
      : raw.cuisine?.trim() || raw.category?.trim()
      ? [raw.cuisine?.trim() || raw.category?.trim() || '']
      : fallback?.cuisines || [],
    rating: Number(raw.rating ?? fallback?.rating ?? 0),
    ratingCount: String(raw.ratingCount ?? fallback?.ratingCount ?? '0'),
    isOnline: Boolean(raw.isOpen ?? raw.isOnline ?? fallback?.isOnline ?? false),
    prepTimeMins: Number(raw.prepTimeMins ?? fallback?.prepTimeMins ?? 25),
    openingHours: raw.openingHours?.trim() || fallback?.openingHours || '09:00 AM',
    closingHours: raw.closingHours?.trim() || fallback?.closingHours || '11:00 PM',
    busyMode: Boolean(raw.busyMode ?? fallback?.busyMode ?? false),
    autoAcceptOrders: Boolean(
      raw.autoAcceptOrders ?? fallback?.autoAcceptOrders ?? false,
    ),
    soundAlertsEnabled: Boolean(
      raw.soundAlertsEnabled ?? fallback?.soundAlertsEnabled ?? true,
    ),
    avatarUrl: raw.image || raw.avatarUrl || fallback?.avatarUrl || '',
  };
}

export const restaurantProfileService = {
  async fetchMyRestaurant(
    accessToken: string,
    fallback?: Partial<RestaurantPartnerProfile>,
  ): Promise<RestaurantAuthResult<RestaurantPartnerProfile>> {
    const res = await requestRestaurantAuthApi<
      CloudRestaurantProfileRecord | { restaurant?: CloudRestaurantProfileRecord }
    >('/restaurants/my-restaurant', {
      method: 'GET',
      accessToken,
    });

    if (!res.ok) return res;

    const raw =
      res.data &&
      typeof res.data === 'object' &&
      'restaurant' in res.data &&
      res.data.restaurant
        ? res.data.restaurant
        : (res.data as CloudRestaurantProfileRecord);

    if (!raw || !raw.id) {
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Restaurant profile response from server was invalid.',
      };
    }

    return {
      ok: true,
      data: mapCloudRestaurantToPartnerProfile(raw, fallback),
    };
  },

  async updateMyRestaurant(
    accessToken: string,
    updates: Partial<
      Pick<
        RestaurantPartnerProfile,
        | 'name'
        | 'ownerName'
        | 'phone'
        | 'email'
        | 'area'
        | 'city'
        | 'cuisines'
        | 'prepTimeMins'
        | 'openingHours'
        | 'closingHours'
        | 'busyMode'
        | 'autoAcceptOrders'
        | 'soundAlertsEnabled'
      >
    >,
    fallback?: Partial<RestaurantPartnerProfile>,
  ): Promise<RestaurantAuthResult<RestaurantPartnerProfile>> {
    const body: Record<string, unknown> = {};
    if (updates.name !== undefined) body.name = updates.name.trim();
    if (updates.ownerName !== undefined) body.ownerName = updates.ownerName.trim();
    if (updates.phone !== undefined) body.phone = updates.phone.trim();
    if (updates.email !== undefined) body.email = updates.email.trim();
    if (updates.area !== undefined) {
      body.area = updates.area.trim();
      body.address = updates.area.trim();
    }
    if (updates.city !== undefined) body.city = updates.city.trim();
    if (updates.cuisines !== undefined) body.cuisines = updates.cuisines;
    if (updates.prepTimeMins !== undefined) body.prepTimeMins = updates.prepTimeMins;
    if (updates.openingHours !== undefined) body.openingHours = updates.openingHours;
    if (updates.closingHours !== undefined) body.closingHours = updates.closingHours;
    if (updates.busyMode !== undefined) body.busyMode = updates.busyMode;
    if (updates.autoAcceptOrders !== undefined) {
      body.autoAcceptOrders = updates.autoAcceptOrders;
    }
    if (updates.soundAlertsEnabled !== undefined) {
      body.soundAlertsEnabled = updates.soundAlertsEnabled;
    }

    const res = await requestRestaurantAuthApi<
      CloudRestaurantProfileRecord | { restaurant?: CloudRestaurantProfileRecord }
    >('/restaurants/my-restaurant', {
      method: 'PATCH',
      accessToken,
      body,
    });

    if (!res.ok) return res;

    const raw =
      res.data &&
      typeof res.data === 'object' &&
      'restaurant' in res.data &&
      res.data.restaurant
        ? res.data.restaurant
        : (res.data as CloudRestaurantProfileRecord);

    if (!raw || !raw.id) {
      return {
        ok: true,
        data: {
          ...(fallback as RestaurantPartnerProfile),
          ...updates,
        },
      };
    }

    return {
      ok: true,
      data: mapCloudRestaurantToPartnerProfile(raw, fallback),
    };
  },
};
