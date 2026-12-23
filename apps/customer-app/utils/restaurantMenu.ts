import type { MenuItem, Restaurant } from '@zisti/shared';

export type DietFilter = 'ALL' | 'VEG' | 'NON_VEG';

export interface MenuSection {
  category: string;
  items: MenuItem[];
}

export interface RestaurantAvailability {
  isOpen: boolean | null;
  statusLabel: string;
  detailStatusLabel: string;
  availableCount: number;
  totalCount: number;
}

/**
 * Only explicitly unavailable dishes (`isAvailable === false`) are treated as sold out;
 * missing/undefined flags default to available so valid items are never wrongly blocked.
 */
export function isDishAvailable(item: Pick<MenuItem, 'isAvailable'> | { isAvailable?: boolean | null }): boolean {
  return item.isAvailable !== false;
}

export function getRestaurantAvailability(
  restaurant: Restaurant & { isOpen?: boolean },
  isOpenOverride?: boolean
): RestaurantAvailability {
  const totalCount = restaurant.menuItems.length;
  const availableCount = restaurant.menuItems.filter((item) => isDishAvailable(item)).length;

  const explicitOpen =
    typeof isOpenOverride === 'boolean'
      ? isOpenOverride
      : typeof restaurant.isOpen === 'boolean'
        ? restaurant.isOpen
        : null;

  const statusLabel =
    explicitOpen === true
      ? 'OPEN'
      : explicitOpen === false
        ? 'CLOSED'
        : availableCount > 0
          ? `${availableCount} ITEMS`
          : 'STATUS N/A';

  const detailStatusLabel =
    explicitOpen === true
      ? 'Open Now'
      : explicitOpen === false
        ? 'Currently Closed'
        : availableCount > 0
          ? `${availableCount} Dishes Available`
          : 'Hours Unavailable';

  return {
    isOpen: explicitOpen,
    statusLabel,
    detailStatusLabel,
    availableCount,
    totalCount,
  };
}

export function filterMenuItemsByDiet(items: MenuItem[], dietFilter: DietFilter): MenuItem[] {
  if (dietFilter === 'VEG') {
    return items.filter((item) => item.isVeg);
  }
  if (dietFilter === 'NON_VEG') {
    return items.filter((item) => !item.isVeg);
  }
  return items;
}

/**
 * Groups restaurant menu items into non-empty sections honoring configured
 * category order first, then any additional item categories in menu order.
 */
export function deriveMenuSections(
  items: MenuItem[],
  configuredCategories: string[],
  dietFilter: DietFilter = 'ALL'
): MenuSection[] {
  const filtered = filterMenuItemsByDiet(items, dietFilter);
  if (filtered.length === 0) return [];

  const grouped = new Map<string, MenuItem[]>();
  for (const item of filtered) {
    const key = item.category?.trim() || 'Other';
    const existing = grouped.get(key);
    if (existing) {
      existing.push(item);
    } else {
      grouped.set(key, [item]);
    }
  }

  const orderedCategories: string[] = [];
  for (const cat of configuredCategories) {
    if (grouped.has(cat) && !orderedCategories.includes(cat)) {
      orderedCategories.push(cat);
    }
  }
  for (const cat of grouped.keys()) {
    if (!orderedCategories.includes(cat)) {
      orderedCategories.push(cat);
    }
  }

  return orderedCategories.map((category) => ({
    category,
    items: grouped.get(category) || [],
  }));
}

export function findActiveCategoryAtOffset(
  categories: string[],
  sectionOffsets: Record<string, number>,
  scrollY: number,
  stickyHeaderHeight: number = 0
): string | null {
  if (categories.length === 0) return null;
  const thresholdY = scrollY + stickyHeaderHeight + 16;
  let active: string | null = categories[0];

  for (const category of categories) {
    const y = sectionOffsets[category];
    if (typeof y === 'number' && y <= thresholdY) {
      active = category;
    }
  }
  return active;
}
