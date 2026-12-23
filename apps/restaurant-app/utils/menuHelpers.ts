import { MenuItem } from '@zisti/shared';

export function extractMenuCategories(menu: MenuItem[]): string[] {
  const seen = new Set<string>();
  const categories: string[] = ['All'];
  for (const item of menu) {
    const cat = item.category?.trim();
    if (cat && !seen.has(cat)) {
      seen.add(cat);
      categories.push(cat);
    }
  }
  return categories;
}

export function filterMenuItems(
  menu: MenuItem[],
  filters: {
    search: string;
    category: string;
    vegOnly: boolean;
  },
): MenuItem[] {
  const q = filters.search.trim().toLowerCase();
  return menu.filter((item) => {
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    const matchesCategory =
      filters.category === 'All' || item.category === filters.category;
    const matchesVeg = filters.vegOnly ? item.isVeg : true;
    return matchesSearch && matchesCategory && matchesVeg;
  });
}

export interface MenuItemValidationResult {
  valid: boolean;
  parsedPrice?: number;
  errors: {
    name?: string;
    price?: string;
  };
}

export function validateMenuItemInput(input: {
  name: string;
  price: string;
}): MenuItemValidationResult {
  const errors: { name?: string; price?: string } = {};
  if (!input.name.trim()) {
    errors.name = 'Dish name is required.';
  }
  const numericPrice = Number(input.price);
  if (!input.price.trim() || !Number.isFinite(numericPrice) || numericPrice <= 0) {
    errors.price = 'Enter a valid price greater than ₹0.';
  }

  if (errors.name || errors.price) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    parsedPrice: Math.round(numericPrice),
    errors: {},
  };
}
