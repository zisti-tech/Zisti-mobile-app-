import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  deriveMenuSections,
  filterMenuItemsByDiet,
  findActiveCategoryAtOffset,
  getRestaurantAvailability,
  isDishAvailable,
} from '../utils/restaurantMenu.ts';

const SAMPLE_RESTAURANT = {
  id: 'rest-test',
  name: 'Test Kitchen',
  tagline: 'Homestyle Indian',
  imageUrl: 'https://example.com/rest.jpg',
  rating: 4.7,
  ratingCount: '500+',
  deliveryTimeMins: '25-35 mins',
  priceForTwo: 300,
  cuisines: ['North Indian', 'Biryani'],
  isPureVeg: false,
  address: {
    area: 'HSR Layout',
    city: 'Bangalore',
    fullAddress: 'HSR Layout, Bangalore',
    coordinates: { latitude: 12.91, longitude: 77.64 },
  },
  menuCategories: ['Recommended', 'Main Course', 'Breads', 'Empty Category'],
  menuItems: [
    {
      id: 'd1',
      name: 'Chicken Biryani',
      description: 'Spicy biryani',
      price: 299,
      isVeg: false,
      imageUrl: 'https://example.com/1.jpg',
      category: 'Recommended',
      isAvailable: true,
    },
    {
      id: 'd2',
      name: 'Paneer Tikka',
      description: 'Chargrilled paneer',
      price: 249,
      isVeg: true,
      imageUrl: 'https://example.com/2.jpg',
      category: 'Recommended',
      isAvailable: true,
    },
    {
      id: 'd3',
      name: 'Garlic Naan',
      description: 'Fresh garlic naan',
      price: 49,
      isVeg: true,
      imageUrl: 'https://example.com/3.jpg',
      category: 'Breads',
      isAvailable: false,
    },
  ],
};

describe('Restaurant Menu Filtering, Sections, Availability & Scroll Spy', () => {
  it('does not infer CLOSED/OPEN from menu items alone when operating status is absent', () => {
    const unknownOpenWithZeroAvail = getRestaurantAvailability({
      ...SAMPLE_RESTAURANT,
      menuItems: SAMPLE_RESTAURANT.menuItems.map((m) => ({ ...m, isAvailable: false })),
    });
    assert.equal(unknownOpenWithZeroAvail.isOpen, null);
    assert.equal(unknownOpenWithZeroAvail.statusLabel, 'STATUS N/A');
    assert.equal(unknownOpenWithZeroAvail.detailStatusLabel, 'Hours Unavailable');

    const unknownOpenWithAvailDishes = getRestaurantAvailability(SAMPLE_RESTAURANT);
    assert.equal(unknownOpenWithAvailDishes.isOpen, null);
    assert.equal(unknownOpenWithAvailDishes.statusLabel, '2 ITEMS');
    assert.equal(unknownOpenWithAvailDishes.detailStatusLabel, '2 Dishes Available');
    assert.equal(unknownOpenWithAvailDishes.availableCount, 2);
    assert.equal(unknownOpenWithAvailDishes.totalCount, 3);

    const explicitOpen = getRestaurantAvailability({ ...SAMPLE_RESTAURANT, isOpen: true });
    assert.equal(explicitOpen.isOpen, true);
    assert.equal(explicitOpen.statusLabel, 'OPEN');

    const explicitClosed = getRestaurantAvailability({ ...SAMPLE_RESTAURANT, isOpen: false });
    assert.equal(explicitClosed.isOpen, false);
    assert.equal(explicitClosed.statusLabel, 'CLOSED');
  });

  it('treats missing/undefined dish isAvailable as available while keeping explicit false sold out', () => {
    assert.equal(isDishAvailable({ isAvailable: true }), true);
    assert.equal(isDishAvailable({ isAvailable: undefined }), true);
    assert.equal(isDishAvailable({ isAvailable: null }), true);
    assert.equal(isDishAvailable({ isAvailable: false }), false);
  });

  it('derives only non-empty menu sections in configured order', () => {
    const allSections = deriveMenuSections(
      SAMPLE_RESTAURANT.menuItems,
      SAMPLE_RESTAURANT.menuCategories,
      'ALL'
    );
    assert.deepEqual(
      allSections.map((s) => s.category),
      ['Recommended', 'Breads']
    );
    assert.equal(allSections[0].items.length, 2);
    assert.equal(allSections[1].items.length, 1);

    const nonVegSections = deriveMenuSections(
      SAMPLE_RESTAURANT.menuItems,
      SAMPLE_RESTAURANT.menuCategories,
      'NON_VEG'
    );
    assert.deepEqual(
      nonVegSections.map((s) => s.category),
      ['Recommended']
    );
    assert.equal(nonVegSections[0].items.length, 1);
    assert.equal(nonVegSections[0].items[0].id, 'd1');
  });

  it('filters veg / non-veg accurately and handles empty diet matches', () => {
    const veg = filterMenuItemsByDiet(SAMPLE_RESTAURANT.menuItems, 'VEG');
    assert.deepEqual(
      veg.map((i) => i.id),
      ['d2', 'd3']
    );

    const vegOnlyRestaurantSections = deriveMenuSections([SAMPLE_RESTAURANT.menuItems[1]], ['Recommended'], 'NON_VEG');
    assert.equal(vegOnlyRestaurantSections.length, 0);
  });

  it('tracks active menu category cleanly across scroll offsets', () => {
    const cats = ['Recommended', 'Main Course', 'Breads'];
    const offsets = {
      Recommended: 400,
      'Main Course': 820,
      Breads: 1200,
    };

    assert.equal(findActiveCategoryAtOffset(cats, offsets, 0, 96), 'Recommended');
    assert.equal(findActiveCategoryAtOffset(cats, offsets, 720, 96), 'Main Course');
    assert.equal(findActiveCategoryAtOffset(cats, offsets, 1100, 96), 'Breads');
  });

  it('uses accurate restaurant/dish images, free delivery copy, and honest review labels', () => {
    const mockSrc = fs.readFileSync('packages/shared/src/mock/restaurants.ts', 'utf8');
    assert.equal(mockSrc.includes('1552611052-33e04de081de'), false);
    assert.equal(mockSrc.includes('1599488615731-7e5c2823ff28'), false);
    assert.equal(mockSrc.includes('1589302168068-964664d93dc0?w=800'), true);
    assert.equal(mockSrc.includes('1563379091339-03b21ab4a4f8?w=500'), true);

    const dishImagesSrc = fs.readFileSync('apps/customer-app/utils/dishImages.ts', 'utf8');
    assert.equal(dishImagesSrc.includes("'item-202': require('../assets/categories/starters.webp')"), true);
    const dishCardSrc = fs.readFileSync('apps/customer-app/components/DishCard.tsx', 'utf8');
    assert.equal(dishCardSrc.includes('resolveDishImageSource'), true);
    assert.equal(fs.existsSync(path.join('apps/customer-app/assets/categories', 'starters.webp')), true);

    const restCardSrc = fs.readFileSync('apps/customer-app/components/RestaurantCard.tsx', 'utf8');
    assert.equal(restCardSrc.includes('Free delivery above {formatINR(restaurant.freeDeliveryThreshold)}'), true);

    const detailSrc = fs.readFileSync('apps/customer-app/app/restaurant/[id].tsx', 'utf8');
    assert.equal(detailSrc.includes('Free delivery above {formatINR(restaurant.freeDeliveryThreshold)}'), true);
    assert.equal(detailSrc.includes('Verified Rating Summary'), false);
    assert.equal(detailSrc.includes('Sample Rating Preview (Dev Only)'), true);
    assert.equal(detailSrc.includes('Customer Reviews Unavailable'), true);
  });
});
