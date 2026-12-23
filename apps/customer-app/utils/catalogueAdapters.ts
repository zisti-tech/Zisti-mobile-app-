import type { MenuItem, Restaurant } from '@zisti/shared';

export interface CloudDishRecord {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  image?: string | null;
  imageUrl?: string | null;
  isVeg?: boolean;
  category?: string;
  inStock?: boolean;
  isAvailable?: boolean;
  rating?: number;
  customisationGroups?: MenuItem['customisationGroups'];
}

export interface CloudRestaurantRecord {
  id: string;
  name: string;
  image?: string | null;
  imageUrl?: string | null;
  cuisine?: string | null;
  cuisines?: string[];
  rating?: number | null;
  ratingCount?: string | number | null;
  deliveryTime?: string | null;
  costForTwo?: number | null;
  address?: string | null;
  area?: string | null;
  city?: string | null;
  isOnline?: boolean | null;
  isOpen?: boolean | null;
  freeDeliveryThreshold?: number | null;
  deliverable?: boolean | null;
  distance?: number | null;
  dishes?: CloudDishRecord[];
  menuItems?: CloudDishRecord[];
  menuCategories?: string[];
}

export function mapCloudDishToMenuItem(raw: CloudDishRecord): MenuItem {
  const resolvedImage =
    typeof raw.imageUrl === 'string' && raw.imageUrl.trim()
      ? raw.imageUrl.trim()
      : typeof raw.image === 'string' && raw.image.trim()
      ? raw.image.trim()
      : '';

  const resolvedAvailability =
    typeof raw.inStock === 'boolean'
      ? raw.inStock
      : typeof raw.isAvailable === 'boolean'
      ? raw.isAvailable
      : true;

  return {
    id: raw.id,
    name: raw.name,
    description: raw.description?.trim() || '',
    price: Number(raw.price) || 0,
    isVeg: typeof raw.isVeg === 'boolean' ? raw.isVeg : true,
    rating: typeof raw.rating === 'number' ? raw.rating : undefined,
    imageUrl: resolvedImage,
    category: raw.category?.trim() || 'Recommended',
    isAvailable: resolvedAvailability,
    customisationGroups: raw.customisationGroups,
  };
}

export function mapCloudRestaurantToRestaurant(
  raw: CloudRestaurantRecord,
): Restaurant {
  const resolvedImage =
    typeof raw.imageUrl === 'string' && raw.imageUrl.trim()
      ? raw.imageUrl.trim()
      : typeof raw.image === 'string' && raw.image.trim()
      ? raw.image.trim()
      : '';

  const cuisines = Array.isArray(raw.cuisines) && raw.cuisines.length > 0
    ? raw.cuisines
    : typeof raw.cuisine === 'string' && raw.cuisine.trim()
    ? raw.cuisine
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    : [];

  const rawDishes = Array.isArray(raw.dishes)
    ? raw.dishes
    : Array.isArray(raw.menuItems)
    ? raw.menuItems
    : [];

  const menuItems = rawDishes.map(mapCloudDishToMenuItem);
  const derivedCategories = Array.from(
    new Set(menuItems.map((m) => m.category).filter(Boolean)),
  );

  const isOpen =
    typeof raw.isOnline === 'boolean'
      ? raw.isOnline
      : typeof raw.isOpen === 'boolean'
      ? raw.isOpen
      : undefined;

  const area = raw.area?.trim() || raw.city?.trim() || '';
  const city = raw.city?.trim() || '';
  const fullAddress =
    typeof raw.address === 'string' && raw.address.trim()
      ? raw.address.trim()
      : [area, city].filter(Boolean).join(', ');

  const isPureVeg =
    menuItems.length > 0 && menuItems.every((item) => item.isVeg);

  return {
    id: raw.id,
    name: raw.name,
    tagline: cuisines.join(' • ') || 'Freshly prepared food',
    imageUrl: resolvedImage,
    cuisines,
    rating: typeof raw.rating === 'number' ? raw.rating : 4.2,
    ratingCount:
      raw.ratingCount !== undefined && raw.ratingCount !== null
        ? String(raw.ratingCount)
        : '',
    deliveryTimeMins: raw.deliveryTime?.trim() || '25-35 mins',
    priceForTwo: typeof raw.costForTwo === 'number' ? raw.costForTwo : 400,
    isPureVeg,
    address: {
      area,
      city,
      fullAddress,
      coordinates: { latitude: 0, longitude: 0 },
    },
    freeDeliveryThreshold:
      typeof raw.freeDeliveryThreshold === 'number'
        ? raw.freeDeliveryThreshold
        : undefined,
    menuCategories:
      Array.isArray(raw.menuCategories) && raw.menuCategories.length > 0
        ? raw.menuCategories
        : derivedCategories,
    menuItems,
  };
}
