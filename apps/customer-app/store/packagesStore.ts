import { create } from 'zustand';
import {
  MINI_PARTY_PACKAGES,
  MiniPartyOrder,
  MONTHLY_LUNCH_PLANS,
  MonthlyLunchSubscription,
  SCHOOL_OFFICE_PLANS,
  SchoolOfficeOrder,
  SUNDAY_FAMILY_PACKAGE,
  SundayFamilyOrder,
} from '@zisti/shared';

interface PackagesState {
  monthlySubscriptions: MonthlyLunchSubscription[];
  miniPartyOrders: MiniPartyOrder[];
  schoolOfficeOrders: SchoolOfficeOrder[];
  sundayFamilyOrders: SundayFamilyOrder[];

  subscribeMonthlyLunch: (params: {
    customerId: string;
    planId: string;
    startDate: string;
    deliveryAddress: string;
    mealPreference: 'VEG' | 'NON_VEG';
  }) => { success: boolean; error?: string; subscription?: MonthlyLunchSubscription };

  createMiniPartyOrder: (params: {
    customerId: string;
    packageId: string;
    guestCount: number;
    eventDate: string;
    deliveryTime: string;
    deliveryAddress: string;
    specialInstructions: string;
  }) => { success: boolean; error?: string; order?: MiniPartyOrder };

  createSchoolOfficeOrder: (params: {
    customerId: string;
    planId: string;
    frequency: 'DAILY' | 'RECURRING';
    recurringDays?: number;
    organizationName: string;
    deliveryLocation: string;
    boxCount: number;
    deliveryDate: string;
    deliveryTime: string;
  }) => { success: boolean; error?: string; order?: SchoolOfficeOrder };

  createSundayFamilyOrder: (params: {
    customerId: string;
    sundayDate: string;
    foodPreference: 'STANDARD_WITH_NON_VEG' | 'EXTRA_SPICY' | 'MILD_FAMILY';
    specialInstructions: string;
    deliveryAddress: string;
  }) => { success: boolean; error?: string; order?: SundayFamilyOrder };
}

export const usePackagesStore = create<PackagesState>((set) => ({
  monthlySubscriptions: [],
  miniPartyOrders: [],
  schoolOfficeOrders: [],
  sundayFamilyOrders: [],

  subscribeMonthlyLunch: ({ customerId, planId, startDate, deliveryAddress, mealPreference }) => {
    const plan = MONTHLY_LUNCH_PLANS.find((p) => p.id === planId);
    if (!plan) return { success: false, error: 'Selected plan not found.' };
    if (!deliveryAddress.trim()) return { success: false, error: 'Delivery address is required.' };

    const start = startDate ? new Date(startDate) : new Date();
    if (Number.isNaN(start.getTime())) return { success: false, error: 'Invalid start date.' };

    const end = new Date(start.getTime());
    end.setDate(end.getDate() + plan.durationDays);

    const subscription: MonthlyLunchSubscription = {
      id: `MLB-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId,
      planId: plan.id,
      planName: plan.name,
      price: plan.price,
      durationDays: plan.durationDays,
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0],
      status: 'ACTIVE',
      deliveryAddress: deliveryAddress.trim(),
      mealPreference,
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      monthlySubscriptions: [subscription, ...state.monthlySubscriptions],
    }));
    return { success: true, subscription };
  },

  createMiniPartyOrder: ({
    customerId,
    packageId,
    guestCount,
    eventDate,
    deliveryTime,
    deliveryAddress,
    specialInstructions,
  }) => {
    const pkg = MINI_PARTY_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) return { success: false, error: 'Package not found.' };
    if (guestCount < 10 || guestCount > 20) {
      return { success: false, error: 'Guest count must be between 10 and 20 members.' };
    }
    if (!eventDate.trim() || !deliveryTime.trim() || !deliveryAddress.trim()) {
      return { success: false, error: 'Please fill event date, delivery time, and address.' };
    }

    const itemSubtotal = pkg.price;
    const taxes = Math.round(itemSubtotal * 0.05);
    const deliveryFee = 0;
    const totalPrice = itemSubtotal + taxes + deliveryFee;

    const order: MiniPartyOrder = {
      id: `MPB-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId,
      packageId: pkg.id,
      packageName: pkg.name,
      guestCount,
      eventDate: eventDate.trim(),
      deliveryTime: deliveryTime.trim(),
      deliveryAddress: deliveryAddress.trim(),
      specialInstructions: specialInstructions.trim(),
      itemSubtotal,
      taxes,
      deliveryFee,
      totalPrice,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      miniPartyOrders: [order, ...state.miniPartyOrders],
    }));
    return { success: true, order };
  },

  createSchoolOfficeOrder: ({
    customerId,
    planId,
    frequency,
    recurringDays = 22,
    organizationName,
    deliveryLocation,
    boxCount,
    deliveryDate,
    deliveryTime,
  }) => {
    const plan = SCHOOL_OFFICE_PLANS.find((p) => p.id === planId);
    if (!plan) return { success: false, error: 'Selected plan not found.' };
    if (!organizationName.trim() || !deliveryLocation.trim()) {
      return { success: false, error: 'School/Office name and delivery location are required.' };
    }
    if (boxCount < 1) return { success: false, error: 'At least 1 lunch box is required.' };
    if (!deliveryDate.trim() || !deliveryTime.trim()) {
      return { success: false, error: 'Delivery date and time are required.' };
    }

    const daysMultiplier = frequency === 'RECURRING' ? Math.max(2, recurringDays) : 1;
    const totalPrice = plan.pricePerBox * boxCount * daysMultiplier;

    const order: SchoolOfficeOrder = {
      id: `SOL-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId,
      planId: plan.id,
      planName: plan.name,
      category: plan.category,
      frequency,
      recurringDays: frequency === 'RECURRING' ? daysMultiplier : undefined,
      organizationName: organizationName.trim(),
      deliveryLocation: deliveryLocation.trim(),
      boxCount,
      deliveryDate: deliveryDate.trim(),
      deliveryTime: deliveryTime.trim(),
      totalPrice,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      schoolOfficeOrders: [order, ...state.schoolOfficeOrders],
    }));
    return { success: true, order };
  },

  createSundayFamilyOrder: ({
    customerId,
    sundayDate,
    foodPreference,
    specialInstructions,
    deliveryAddress,
  }) => {
    if (!sundayDate.trim() || !deliveryAddress.trim()) {
      return { success: false, error: 'Sunday date and delivery address are required.' };
    }
    const d = new Date(sundayDate);
    if (Number.isNaN(d.getTime()) || d.getUTCDay() !== 0) {
      return { success: false, error: 'Please select a valid Sunday date.' };
    }

    const order: SundayFamilyOrder = {
      id: `SUN-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId,
      packageId: SUNDAY_FAMILY_PACKAGE.id,
      packageName: SUNDAY_FAMILY_PACKAGE.name,
      sundayDate: sundayDate.trim(),
      foodPreference,
      specialInstructions: specialInstructions.trim(),
      deliveryAddress: deliveryAddress.trim(),
      totalPrice: SUNDAY_FAMILY_PACKAGE.price,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      sundayFamilyOrders: [order, ...state.sundayFamilyOrders],
    }));
    return { success: true, order };
  },
}));
