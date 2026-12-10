import { create } from 'zustand';
import {
  DeliveryHistoryItem,
  DeliveryOffer,
  DeliveryPartnerProfile,
  MOCK_DELIVERY_HISTORY,
  MOCK_DELIVERY_PARTNER,
  MOCK_NEW_OFFER,
} from '@zisti/shared';

interface DeliveryState {
  profile: DeliveryPartnerProfile;
  isOnline: boolean;
  activeOffer: DeliveryOffer | null;
  activeDelivery: {
    orderId: string;
    customerName: string;
    customerPhone: string;
    pickupRestaurant: string;
    pickupAddress: string;
    dropAddress: string;
    payout: number;
    expectedOtp: string;
    status: 'EN_ROUTE_PICKUP' | 'AT_RESTAURANT' | 'PICKED_UP' | 'EN_ROUTE_DROP' | 'ARRIVED';
  } | null;
  earningsHistory: DeliveryHistoryItem[];
  toggleDuty: () => void;
  showSimulatedOffer: () => void;
  acceptOffer: (offer: DeliveryOffer) => void;
  declineOffer: () => void;
  completeDelivery: (enteredOtp: string) => boolean;
}

export const useDeliveryStore = create<DeliveryState>((set, get) => ({
  profile: MOCK_DELIVERY_PARTNER,
  isOnline: true,
  activeOffer: null,
  activeDelivery: {
    orderId: 'Z123456',
    customerName: 'Rahul Sharma',
    customerPhone: '+91 98765 43210',
    pickupRestaurant: 'Spice Villa',
    pickupAddress: '14th Main, Sector 4, HSR Layout',
    dropAddress: '123, 4th Cross, HSR Layout, Bangalore - 560102',
    payout: 62,
    expectedOtp: '4821',
    status: 'EN_ROUTE_DROP',
  },
  earningsHistory: MOCK_DELIVERY_HISTORY,

  toggleDuty: () => {
    set((state) => ({
      isOnline: !state.isOnline,
      profile: {
        ...state.profile,
        isOnline: !state.isOnline,
      },
    }));
  },

  showSimulatedOffer: () => {
    set({ activeOffer: MOCK_NEW_OFFER });
  },

  acceptOffer: (offer: DeliveryOffer) => {
    set({
      activeOffer: null,
      activeDelivery: {
        orderId: offer.orderId,
        customerName: offer.dropCustomerName,
        customerPhone: '+91 98765 43210',
        pickupRestaurant: offer.pickupRestaurantName,
        pickupAddress: `${offer.pickupArea}, Bangalore`,
        dropAddress: `${offer.dropArea}, Bangalore`,
        payout: offer.payout,
        expectedOtp: '4821',
        status: 'EN_ROUTE_PICKUP',
      },
    });
  },

  declineOffer: () => {
    set({ activeOffer: null });
  },

  completeDelivery: (enteredOtp: string) => {
    const { activeDelivery, earningsHistory, profile } = get();
    if (!activeDelivery) return false;

    if (enteredOtp.trim() === activeDelivery.expectedOtp) {
      const newHistoryItem: DeliveryHistoryItem = {
        orderId: `#${activeDelivery.orderId}`,
        time: 'Just now',
        date: 'Today',
        amount: activeDelivery.payout,
        pickup: activeDelivery.pickupRestaurant,
        drop: activeDelivery.dropAddress,
        status: 'COMPLETED',
      };

      set({
        activeDelivery: null,
        earningsHistory: [newHistoryItem, ...earningsHistory],
        profile: {
          ...profile,
          totalEarningsToday: profile.totalEarningsToday + activeDelivery.payout,
          totalDeliveriesToday: profile.totalDeliveriesToday + 1,
        },
      });
      return true;
    }
    return false;
  },
}));
