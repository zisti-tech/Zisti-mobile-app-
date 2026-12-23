const MONTHLY_LUNCH_PLANS = [
  { id: 'mlb-veg-22', name: 'Classic Homestyle Veg Tiffin', price: 2499, durationDays: 22 },
  { id: 'mlb-exec-30', name: 'Executive 30-Day Combo', price: 3499, durationDays: 30 },
  { id: 'mlb-protein-22', name: 'High-Protein Fitness Lunch', price: 3199, durationDays: 22 },
];

const MINI_PARTY_PACKAGES = [
  { id: 'mpb-10', name: 'Kitty Party Classic Box', minGuests: 10, maxGuests: 12, price: 2499 },
  { id: 'mpb-15', name: 'Celebration Feast Box', minGuests: 14, maxGuests: 16, price: 3699 },
  { id: 'mpb-20', name: 'Grand Gathering Mini Party Box', minGuests: 18, maxGuests: 20, price: 4799 },
];

const SCHOOL_OFFICE_PLANS = [
  { id: 'sop-school-kids', name: 'School Kids Balanced Bento', category: 'SCHOOL', pricePerBox: 119 },
  { id: 'sop-school-junior', name: 'School Junior Nutrition Combo', category: 'SCHOOL', pricePerBox: 139 },
  { id: 'sop-office-exec', name: 'Office Executive Meal Box', category: 'OFFICE', pricePerBox: 169 },
  { id: 'sop-office-team', name: 'Corporate Team Feast Box', category: 'OFFICE', pricePerBox: 199 },
];

const SUNDAY_FAMILY_PACKAGE = {
  id: 'sun-family-4',
  name: 'Sunday with Zisti — Family Feast',
  servesCount: 4,
  price: 1499,
};

module.exports = {
  MONTHLY_LUNCH_PLANS,
  MINI_PARTY_PACKAGES,
  SCHOOL_OFFICE_PLANS,
  SUNDAY_FAMILY_PACKAGE,
};
