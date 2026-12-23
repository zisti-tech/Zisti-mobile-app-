import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildCartItemKey,
  calculateBill,
  getCartItemUnitPrice,
} from '../../../packages/shared/src/utils/index.ts';
import {
  calculateCustomizedLineTotal,
  calculateCustomizedUnitPrice,
  flattenSelectedCustomisations,
  initializeSelections,
  toggleOptionSelection,
  validateCustomisationSelections,
} from '../utils/foodCustomisation.ts';

const TEST_GROUPS = [
  {
    id: 'grp-size',
    title: 'Portion Size',
    selectionType: 'SINGLE',
    required: true,
    options: [
      { id: 'opt-reg', name: 'Regular', additionalPrice: 0, isDefault: true, isAvailable: true },
      { id: 'opt-large', name: 'Large', additionalPrice: 80, isAvailable: true },
      { id: 'opt-jumbo', name: 'Jumbo', additionalPrice: 140, isAvailable: false },
    ],
  },
  {
    id: 'grp-addons',
    title: 'Add-ons & Toppings',
    selectionType: 'MULTIPLE',
    required: false,
    maxSelections: 2,
    options: [
      { id: 'opt-raita', name: 'Mint Raita', additionalPrice: 30, isVeg: true, isAvailable: true },
      { id: 'opt-egg', name: 'Boiled Egg', additionalPrice: 25, isVeg: false, isAvailable: true },
      { id: 'opt-gravy', name: 'Extra Salan', additionalPrice: 35, isVeg: true, isAvailable: true },
    ],
  },
];

describe('Food Details Customisation & Cart Pricing Integration', () => {
  it('initializes defaults cleanly and skips unavailable default options', () => {
    const sel = initializeSelections(TEST_GROUPS);
    assert.deepEqual(sel['grp-size'], ['opt-reg']);
    assert.deepEqual(sel['grp-addons'], []);
  });

  it('validates missing required customisation group and clears once selected', () => {
    const requiredNoDefault = [
      {
        ...TEST_GROUPS[0],
        options: TEST_GROUPS[0].options.map((o) => ({ ...o, isDefault: false })),
      },
    ];
    const emptySel = initializeSelections(requiredNoDefault);
    const errors = validateCustomisationSelections(requiredNoDefault, emptySel);
    assert.equal(errors.length, 1);
    assert.equal(errors[0].groupId, 'grp-size');

    const { nextIds } = toggleOptionSelection(requiredNoDefault[0], [], 'opt-large');
    const afterErrors = validateCustomisationSelections(requiredNoDefault, { 'grp-size': nextIds });
    assert.equal(afterErrors.length, 0);
  });

  it('enforces single-select, multi-select max limits, and blocks unavailable options', () => {
    const unavailRes = toggleOptionSelection(TEST_GROUPS[0], ['opt-reg'], 'opt-jumbo');
    assert.deepEqual(unavailRes.nextIds, ['opt-reg']);
    assert.ok(unavailRes.limitWarning);

    // Multi-select up to 2
    let addons = [];
    addons = toggleOptionSelection(TEST_GROUPS[1], addons, 'opt-raita').nextIds;
    addons = toggleOptionSelection(TEST_GROUPS[1], addons, 'opt-egg').nextIds;
    const thirdAttempt = toggleOptionSelection(TEST_GROUPS[1], addons, 'opt-gravy');
    assert.equal(thirdAttempt.nextIds.length, 2);
    assert.ok(thirdAttempt.limitWarning?.includes('up to 2'));
  });

  it('updates dynamic unit price and line total from selected customisations and quantity', () => {
    const selections = {
      'grp-size': ['opt-large'],
      'grp-addons': ['opt-raita', 'opt-egg'],
    };
    const flattened = flattenSelectedCustomisations(TEST_GROUPS, selections);
    const unit = calculateCustomizedUnitPrice(269, flattened);
    assert.equal(unit, 269 + 80 + 30 + 25);
    assert.equal(calculateCustomizedLineTotal(269, flattened, 3), unit * 3);
  });

  it('distinguishes separately customised variants of the same dish and computes bill accurately', () => {
    const baseDish = {
      id: 'item-101',
      name: 'Chicken Biryani',
      description: '',
      price: 299,
      isVeg: false,
      imageUrl: '',
      category: 'Recommended',
      isAvailable: true,
    };

    const variantA = [
      { groupId: 'grp-size', groupTitle: 'Portion', optionId: 'opt-reg', optionName: 'Regular', additionalPrice: 0 },
    ];
    const variantB = [
      { groupId: 'grp-size', groupTitle: 'Portion', optionId: 'opt-large', optionName: 'Large', additionalPrice: 80 },
      { groupId: 'grp-addons', groupTitle: 'Add-ons', optionId: 'opt-raita', optionName: 'Mint Raita', additionalPrice: 30 },
    ];

    const keyA = buildCartItemKey(baseDish.id, variantA);
    const keyB = buildCartItemKey(baseDish.id, variantB);
    assert.notEqual(keyA, keyB);

    const cartItems = [
      { cartItemKey: keyA, restaurantId: 'rest-1', restaurantName: 'Spice Villa', menuItem: baseDish, quantity: 1, selectedCustomisations: variantA },
      { cartItemKey: keyB, restaurantId: 'rest-1', restaurantName: 'Spice Villa', menuItem: baseDish, quantity: 2, selectedCustomisations: variantB },
    ];

    assert.equal(getCartItemUnitPrice(cartItems[0]), 299);
    assert.equal(getCartItemUnitPrice(cartItems[1]), 409);

    const bill = calculateBill(cartItems);
    assert.equal(bill.itemTotal, 299 + 409 * 2); // 1117
    assert.equal(bill.deliveryFee, 0); // > 199 free delivery
    assert.equal(bill.platformFee, 5);
    assert.equal(bill.taxes, Math.round(1117 * 0.05)); // 56
    assert.equal(bill.grandTotal, 1117 + 5 + 56); // 1178
  });
});
