import {
  MiniPartyPackage,
  MonthlyLunchPlan,
  SchoolOfficePlan,
  SundayFamilyPackage,
} from '../types';

export const MONTHLY_LUNCH_PLANS: MonthlyLunchPlan[] = [
  {
    id: 'mlb-veg-22',
    name: 'Classic Homestyle Veg Tiffin',
    subtitle: 'Wholesome daily lunch prepared fresh every morning',
    price: 2499,
    durationDays: 22,
    isVegOnly: true,
    mealsPerDay: '1 Lunch Box (4 Rotis, Sabzi, Dal, Rice, Salad)',
    highlightBadge: 'MOST POPULAR',
    dailyMenuPreview: [
      { day: 'Mon', menu: 'Paneer Butter Masala, Dal Tadka, 4 Phulkas, Jeera Rice' },
      { day: 'Tue', menu: 'Aloo Gobi, Rajma Masala, 4 Chapatis, Steamed Rice' },
      { day: 'Wed', menu: 'Kadai Paneer, Dal Makhani, 4 Rotis, Pulao, Boondi Raita' },
      { day: 'Thu', menu: 'Chole Bhature / Roti Combo, Mix Veg, Curd Rice' },
      { day: 'Fri', menu: 'Palak Paneer, Yellow Dal, 4 Phulkas, Peas Pulao' },
      { day: 'Sat', menu: 'Special Veg Dum Biryani, Mirchi Salan, Gulab Jamun' },
    ],
  },
  {
    id: 'mlb-exec-30',
    name: 'Executive 30-Day Combo',
    subtitle: 'Full month coverage including Saturdays & Sundays',
    price: 3499,
    durationDays: 30,
    isVegOnly: false,
    mealsPerDay: '1 Executive Box (Veg / Non-Veg choice, Sweet included)',
    highlightBadge: 'BEST VALUE',
    dailyMenuPreview: [
      { day: 'Mon', menu: 'Homestyle Chicken Curry / Paneer Kadai, Dal, Rice, 4 Rotis' },
      { day: 'Tue', menu: 'Egg Masala / Bhindi Fry, Dal Fry, Jeera Rice, Salad' },
      { day: 'Wed', menu: 'Butter Chicken / Shahi Paneer, 2 Naan, Pulao, Sweet' },
      { day: 'Thu', menu: 'Mutton Rogan Josh / Veg Kofta, Dal, Rice, 3 Rotis' },
      { day: 'Fri', menu: 'Chicken Tikka Masala / Malai Kofta, Lachha Paratha, Rice' },
      { day: 'Sat-Sun', menu: 'Royal Chicken Dum Biryani / Veg Hyderabadi Biryani + Raita' },
    ],
  },
  {
    id: 'mlb-protein-22',
    name: 'High-Protein Fitness Lunch',
    subtitle: 'Macro-balanced meals with 40g+ protein per box',
    price: 3199,
    durationDays: 22,
    isVegOnly: false,
    mealsPerDay: 'Grilled Protein Bowl + Brown Rice / Millet Rotis',
    dailyMenuPreview: [
      { day: 'Mon-Wed', menu: 'Herb Grilled Chicken / Soya Paneer Tikka, Quinoa, Stir-Fry' },
      { day: 'Thu-Sat', menu: 'Tandoori Chicken / Paneer Bhurji, 3 Ragi Rotis, Sprouts' },
    ],
  },
];

export const MINI_PARTY_PACKAGES: MiniPartyPackage[] = [
  {
    id: 'mpb-10',
    name: 'Kitty Party Classic Box',
    guestRangeLabel: '10–12 Guests',
    minGuests: 10,
    maxGuests: 12,
    price: 2499,
    isVegOptionAvailable: true,
    items: [
      { name: 'Paneer Tikka Starters', quantity: '24 pcs', isVeg: true },
      { name: 'Veg Spring Rolls', quantity: '24 pcs', isVeg: true },
      { name: 'Dal Makhani & Paneer Lababdar', quantity: '1.5 kg each', isVeg: true },
      { name: 'Assorted Butter Naan & Kulcha', quantity: '30 pcs', isVeg: true },
      { name: 'Subz Dum Biryani + Raita', quantity: '2.5 kg', isVeg: true },
      { name: 'Hot Gulab Jamun', quantity: '24 pcs', isVeg: true },
    ],
  },
  {
    id: 'mpb-15',
    name: 'Celebration Feast Box',
    guestRangeLabel: '14–16 Guests',
    minGuests: 14,
    maxGuests: 16,
    price: 3699,
    isVegOptionAvailable: true,
    items: [
      { name: 'Chicken Malai Kebab', quantity: '30 pcs', isVeg: false },
      { name: 'Hara Bhara Kebab', quantity: '30 pcs', isVeg: true },
      { name: 'Butter Chicken & Kadai Paneer', quantity: '2 kg each', isVeg: false },
      { name: 'Garlic Naan & Tandoori Roti', quantity: '45 pcs', isVeg: true },
      { name: 'Hyderabadi Chicken Dum Biryani', quantity: '3.5 kg', isVeg: false },
      { name: 'Moong Dal Halwa', quantity: '1.5 kg', isVeg: true },
    ],
  },
  {
    id: 'mpb-20',
    name: 'Grand Gathering Mini Party Box',
    guestRangeLabel: '18–20 Guests',
    minGuests: 18,
    maxGuests: 20,
    price: 4799,
    isVegOptionAvailable: true,
    items: [
      { name: 'Tandoori Platter (Chicken + Paneer)', quantity: '40 pcs', isVeg: false },
      { name: 'Crispy Corn & Chilli Mushroom', quantity: '2 kg', isVeg: true },
      { name: 'Chicken Curry, Paneer Makhani & Dal', quantity: '2.5 kg each', isVeg: false },
      { name: 'Assorted Indian Breads Basket', quantity: '60 pcs', isVeg: true },
      { name: 'Zisti Signature Dum Biryani', quantity: '4.5 kg', isVeg: false },
      { name: 'Gulab Jamun + Brownie Bites', quantity: '40 pcs', isVeg: true },
    ],
  },
];

export const SCHOOL_OFFICE_PLANS: SchoolOfficePlan[] = [
  {
    id: 'sop-school-kids',
    name: 'School Kids Balanced Bento',
    category: 'SCHOOL',
    pricePerBox: 119,
    description: 'Zero-maida, mild-spiced, leak-proof kids bento box delivered before recess.',
    sampleItems: ['2 Ghee Phulkas / Mini Paratha', 'Mild Paneer / Veg Curry', 'Seasonal Fruit Cup', 'Dates Energy Bite'],
    isVeg: true,
  },
  {
    id: 'sop-school-junior',
    name: 'School Junior Nutrition Combo',
    category: 'SCHOOL',
    pricePerBox: 139,
    description: 'Ideal for students & school staff; wholesome carbs, protein and fresh curd.',
    sampleItems: ['Jeera Rice & Dal Tadka', 'Veg Cutlet (2 pcs)', 'Aloo Matar Sabzi', 'Buttermilk'],
    isVeg: true,
  },
  {
    id: 'sop-office-exec',
    name: 'Office Executive Meal Box',
    category: 'OFFICE',
    pricePerBox: 169,
    description: 'Fresh desk-ready corporate lunch box for individual professionals or teams.',
    sampleItems: ['3 Rotis + Steamed Rice', 'Dal + Choice of Veg/Chicken Curry', 'Fresh Salad', 'Gulab Jamun'],
    isVeg: false,
  },
  {
    id: 'sop-office-team',
    name: 'Corporate Team Feast Box',
    category: 'OFFICE',
    pricePerBox: 199,
    description: 'Bulk office lunch box with beverage & starter, suitable for 5–100+ employees.',
    sampleItems: ['Signature Biryani / North Indian Thali', 'Tandoori Starter (2 pcs)', 'Raita & Mint Chutney', 'Sweet Dish'],
    isVeg: false,
  },
];

export const SUNDAY_FAMILY_PACKAGE: SundayFamilyPackage = {
  id: 'sun-family-4',
  name: 'Sunday with Zisti — Family Feast',
  servesCount: 4,
  price: 1499,
  tagline: 'Full-day Sunday feast for 4 family members (Breakfast, Lunch & Dinner included)',
  meals: [
    {
      slot: 'Breakfast',
      title: '9:00 AM — Morning South & North Indian Spread',
      items: [
        '8 Fluffy Idlis & 4 Crispy Medu Vadas',
        '4 Ghee Masala Dosas with Sambar & 3 Chutneys',
        '4 Cups Traditional Filter Coffee / Masala Chai',
      ],
      hasNonVegOption: false,
    },
    {
      slot: 'Lunch',
      title: '1:30 PM — Royal Sunday Non-Veg & Veg Family Feast',
      items: [
        'Zisti Special Chicken Dum Biryani (Family Handi for 4)',
        'Paneer Tikka Masala & Dal Tadka',
        '8 Butter Naans + Mirchi Ka Salan + Boondi Raita',
        '4 Hot Gulab Jamuns',
      ],
      hasNonVegOption: true,
      nonVegHighlight: 'Includes Signature Non-Veg Meal: Chicken Dum Biryani',
    },
    {
      slot: 'Dinner',
      title: '8:00 PM — Comfort Family Dinner',
      items: [
        'Malai Kofta & Homestyle Yellow Dal',
        '12 Soft Ghee Phulkas + Jeera Peas Pulao',
        'Crispy Papad, Pickle & Fresh Green Salad',
      ],
      hasNonVegOption: false,
    },
  ],
};

export const MEAL_PASS_DEPOSIT_PRESETS = [
  { deposit: 100, bonus: 10, total: 110 },
  { deposit: 200, bonus: 20, total: 220 },
  { deposit: 500, bonus: 50, total: 550 },
  { deposit: 1000, bonus: 100, total: 1100 },
];
