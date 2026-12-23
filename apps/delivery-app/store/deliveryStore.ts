import { create } from 'zustand';
import {
  Coordinates,
  DeliveryHistoryItem,
  DeliveryOffer,
  DeliveryPartnerProfile,
} from '@zisti/shared';
import { canPartnerGoOnDuty } from '../utils/partnerAuthValidation';
import { deliveryDispatchService, getDeliveryDispatchApiBaseUrl } from '../services/deliveryDispatchService';
import {
  startBackgroundDeliveryTracking,
  stopBackgroundDeliveryTracking,
} from '../services/backgroundLocationService';
import { usePartnerAuthStore } from './partnerAuthStore';

export type DeliveryTaskStatus =
  | 'EN_ROUTE_PICKUP'
  | 'AT_RESTAURANT'
  | 'PICKED_UP'
  | 'EN_ROUTE_DROP'
  | 'ARRIVED';

export interface ActiveDeliveryTask {
  orderId: string;
  customerName: string;
  customerPhone?: string;
  pickupRestaurant: string;
  pickupAddress: string;
  dropAddress: string;
  pickupCoords?: Coordinates;
  dropCoords?: Coordinates;
  payout: number;
  expectedOtp?: string;
  status: DeliveryTaskStatus;
}

export interface PartnerProfileDetails {
  vehicleLabel?: string;
  licenseVerified?: boolean;
  payoutAccountLabel?: string;
  totalTrips?: number;
  avatarUrl?: string;
}

export interface CompleteDeliveryResult {
  ok: boolean;
  code?: 'NO_ACTIVE_DELIVERY' | 'INVALID_OTP' | 'BACKEND_UNAVAILABLE';
  message?: string;
}

interface DeliveryState {
  profile: (DeliveryPartnerProfile & PartnerProfileDetails) | null;
  isOnline: boolean;
  isAvailabilityUpdating: boolean;
  activeOffer: DeliveryOffer | null;
  availableOffers: DeliveryOffer[];
  isOffersLoading: boolean;
  offersError: string | null;
  _offersRequestSeq?: number;
  _assignmentRequestSeq?: number;
  isDispatchActionInFlight: boolean;
  activeDelivery: ActiveDeliveryTask | null;
  earningsHistory: DeliveryHistoryItem[];
  setActiveOffer: (offer: DeliveryOffer | null) => void;
  toggleDuty: () => { ok: boolean; message?: string };
  syncAvailability: () => Promise<{ ok: boolean; message?: string }>;
  toggleDutyRemote: () => Promise<{ ok: boolean; message?: string }>;
  fetchAvailableOffers: (options?: { silent?: boolean }) => Promise<{ ok: boolean; message?: string }>;
  fetchOfferById: (offerId: string) => Promise<{ ok: boolean; message?: string }>;
  acceptOfferRemote: (offerId: string) => Promise<{ ok: boolean; message?: string }>;
  declineOfferRemote: (offerId: string, reason?: string) => Promise<{ ok: boolean; message?: string }>;
  refreshActiveAssignment: () => Promise<{ ok: boolean; message?: string }>;
  clearActiveDelivery: () => void;
  pickupOrderRemote: (pickupOtp: string) => Promise<{ ok: boolean; message?: string }>;
  advanceStageRemote: (nextStatus: DeliveryTaskStatus) => Promise<{ ok: boolean; message?: string }>;
  uploadLocation: (coords: { latitude: number; longitude: number; accuracyMeters?: number }) => Promise<void>;
  acceptOffer: (offer: DeliveryOffer) => void;
  declineOffer: () => void;
  completeDelivery: (enteredOtp: string) => Promise<CompleteDeliveryResult>;
}

function getDeliveryApiBaseUrl(): string {
  return (process.env.EXPO_PUBLIC_DELIVERY_API_URL || '').trim().replace(/\/$/, '');
}

export const useDeliveryStore = create<DeliveryState>((set, get) => ({
  profile: null,
  isOnline: false,
  isAvailabilityUpdating: false,
  activeOffer: null,
  availableOffers: [],
  isOffersLoading: false,
  offersError: null,
  isDispatchActionInFlight: false,
  activeDelivery: null,
  earningsHistory: [],

  setActiveOffer: (offer) => set({ activeOffer: offer }),

  toggleDuty: () => {
    const { profile, isOnline } = get();
    const authPartner = usePartnerAuthStore.getState().partner;
    if (!canPartnerGoOnDuty(authPartner?.accountStatus)) {
      return {
        ok: false,
        message: 'Only approved delivery partners can go online.',
      };
    }
    if (!profile && !authPartner) {
      return {
        ok: false,
        message: 'Partner authentication is required before going online.',
      };
    }
    const nextOnline = !isOnline;
    set({
      isOnline: nextOnline,
      profile: profile
        ? {
            ...profile,
            isOnline: nextOnline,
          }
        : null,
    });
    return { ok: true };
  },

  syncAvailability: async () => {
    const accessToken = usePartnerAuthStore.getState().accessToken;
    const res = await deliveryDispatchService.getAvailability(accessToken);
    if (!res.ok) {
      return { ok: false, message: res.message };
    }
    const { profile } = get();
    set({
      isOnline: res.data.isOnline,
      profile: profile ? { ...profile, isOnline: res.data.isOnline } : null,
    });
    return { ok: true };
  },

  toggleDutyRemote: async () => {
    const { isOnline, isAvailabilityUpdating } = get();
    if (isAvailabilityUpdating) {
      return {
        ok: false,
        message: 'Availability update already in progress.',
      };
    }
    if (!getDeliveryDispatchApiBaseUrl()) {
      return {
        ok: false,
        message: 'Delivery dispatch backend is not configured yet.',
      };
    }

    const authState = usePartnerAuthStore.getState();
    if (!canPartnerGoOnDuty(authState.partner?.accountStatus)) {
      return {
        ok: false,
        message: 'Only approved delivery partners can go online.',
      };
    }

    set({ isAvailabilityUpdating: true });
    try {
      const res = await deliveryDispatchService.setAvailability(
        authState.accessToken,
        !isOnline,
      );
      if (!res.ok) {
        set({ isAvailabilityUpdating: false });
        return { ok: false, message: res.message };
      }
      const { profile } = get();
      set({
        isOnline: res.data.isOnline,
        isAvailabilityUpdating: false,
        profile: profile ? { ...profile, isOnline: res.data.isOnline } : null,
      });
      return { ok: true };
    } catch (err) {
      set({ isAvailabilityUpdating: false });
      return {
        ok: false,
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to update availability right now.',
      };
    }
  },

  fetchAvailableOffers: async (options) => {
    const accessToken = usePartnerAuthStore.getState().accessToken;
    if (!getDeliveryDispatchApiBaseUrl() || !accessToken) {
      return { ok: false, message: 'Delivery dispatch backend is not configured yet.' };
    }
    const seq = (get()._offersRequestSeq ?? 0) + 1;
    const silent = Boolean(options?.silent) && get().availableOffers.length > 0;
    set({
      _offersRequestSeq: seq,
      ...(silent ? {} : { isOffersLoading: true }),
      offersError: null,
    });
    try {
      const res = await deliveryDispatchService.listAvailableOffers(accessToken);
      if (seq !== get()._offersRequestSeq) {
        return { ok: true };
      }
      if (!res.ok) {
        set({ isOffersLoading: false, offersError: res.message });
        return { ok: false, message: res.message };
      }
      set((s) => ({
        availableOffers: res.data.offers,
        activeOffer: res.data.offers[0] ?? null,
        activeDelivery: s.isDispatchActionInFlight
          ? s.activeDelivery
          : res.data.activeAssignment,
        isOffersLoading: false,
        offersError: null,
      }));
      return { ok: true };
    } catch (err) {
      if (seq !== get()._offersRequestSeq) {
        return { ok: true };
      }
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to refresh available offers right now.';
      set({ isOffersLoading: false, offersError: message });
      return { ok: false, message };
    }
  },

  fetchOfferById: async (offerId: string) => {
    const accessToken = usePartnerAuthStore.getState().accessToken;
    const res = await deliveryDispatchService.getOfferById(accessToken, offerId);
    if (!res.ok) {
      set({ activeOffer: null });
      return { ok: false, message: res.message };
    }
    set({ activeOffer: res.data.offer });
    return { ok: true };
  },

  acceptOfferRemote: async (offerId: string) => {
    if (get().isDispatchActionInFlight) {
      return { ok: false, message: 'Dispatch request already in progress.' };
    }
    if (get().activeDelivery) {
      return { ok: false, message: 'Complete your current active delivery first.' };
    }
    const accessToken = usePartnerAuthStore.getState().accessToken;
    set({ isDispatchActionInFlight: true });
    try {
      const res = await deliveryDispatchService.acceptOffer(accessToken, offerId);
      if (!res.ok) {
        set({ isDispatchActionInFlight: false });
        return { ok: false, message: res.message };
      }
      set((s) => ({
        _offersRequestSeq: (s._offersRequestSeq ?? 0) + 1,
        _assignmentRequestSeq: (s._assignmentRequestSeq ?? 0) + 1,
        activeOffer: null,
        availableOffers: s.availableOffers.filter((o) => o.id !== offerId && o.orderId !== offerId),
        activeDelivery: res.data.assignment,
        isDispatchActionInFlight: false,
      }));
      void startBackgroundDeliveryTracking();
      await get().fetchAvailableOffers({ silent: true });
      return { ok: true };
    } catch (err) {
      set({ isDispatchActionInFlight: false });
      return {
        ok: false,
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to accept delivery offer right now.',
      };
    }
  },

  declineOfferRemote: async (offerId: string, reason?: string) => {
    if (get().isDispatchActionInFlight) {
      return { ok: false, message: 'Dispatch request already in progress.' };
    }
    const accessToken = usePartnerAuthStore.getState().accessToken;
    set({ isDispatchActionInFlight: true });
    try {
      const res = await deliveryDispatchService.rejectOffer(accessToken, offerId, reason);
      if (!res.ok) {
        set({ isDispatchActionInFlight: false });
        return { ok: false, message: res.message };
      }
      set((s) => {
        const remaining = s.availableOffers.filter((o) => o.id !== offerId && o.orderId !== offerId);
        return {
          _offersRequestSeq: (s._offersRequestSeq ?? 0) + 1,
          availableOffers: remaining,
          activeOffer: remaining[0] ?? null,
          isDispatchActionInFlight: false,
        };
      });
      await get().fetchAvailableOffers({ silent: true });
      return { ok: true };
    } catch (err) {
      set({ isDispatchActionInFlight: false });
      return {
        ok: false,
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to reject delivery offer right now.',
      };
    }
  },

  refreshActiveAssignment: async () => {
    const accessToken = usePartnerAuthStore.getState().accessToken;
    const seq = (get()._assignmentRequestSeq ?? 0) + 1;
    set({ _assignmentRequestSeq: seq });
    try {
      const res = await deliveryDispatchService.getActiveAssignment(accessToken);
      if (seq !== get()._assignmentRequestSeq) {
        return { ok: true };
      }
      if (!res.ok) {
        return { ok: false, message: res.message };
      }
      set({ activeDelivery: res.data.assignment });
      if (res.data.assignment) {
        void startBackgroundDeliveryTracking();
      } else {
        void stopBackgroundDeliveryTracking();
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to restore active delivery right now.',
      };
    }
  },

  clearActiveDelivery: () => {
    set({ activeDelivery: null });
    void stopBackgroundDeliveryTracking();
  },

  pickupOrderRemote: async (pickupOtp: string) => {
    const { activeDelivery, isDispatchActionInFlight } = get();
    if (isDispatchActionInFlight) {
      return { ok: false, message: 'Pickup confirmation already in progress.' };
    }
    if (!activeDelivery) {
      return { ok: false, message: 'No active delivery found.' };
    }
    const cleanedOtp = pickupOtp.trim();
    if (!/^\d{4}$/.test(cleanedOtp)) {
      return { ok: false, message: 'Please enter a valid 4-digit pickup OTP.' };
    }
    if (!getDeliveryDispatchApiBaseUrl()) {
      return { ok: false, message: 'Delivery dispatch backend is not configured yet.' };
    }
    const accessToken = usePartnerAuthStore.getState().accessToken;
    set({ isDispatchActionInFlight: true });
    try {
      const res = await deliveryDispatchService.pickupOrder(
        accessToken,
        activeDelivery.orderId,
        cleanedOtp,
      );
      if (!res.ok) {
        set({ isDispatchActionInFlight: false });
        return { ok: false, message: res.message };
      }
      set((s) => ({
        _assignmentRequestSeq: (s._assignmentRequestSeq ?? 0) + 1,
        activeDelivery: res.data.assignment,
        isDispatchActionInFlight: false,
      }));
      await get().refreshActiveAssignment();
      return { ok: true };
    } catch (err) {
      set({ isDispatchActionInFlight: false });
      return {
        ok: false,
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to verify pickup OTP right now.',
      };
    }
  },

  advanceStageRemote: async (nextStatus: DeliveryTaskStatus) => {
    const { activeDelivery } = get();
    if (!activeDelivery) {
      return { ok: false, message: 'No active delivery found.' };
    }
    if (nextStatus === 'PICKED_UP') {
      return {
        ok: false,
        message: 'Pickup requires the 4-digit restaurant pickup OTP.',
      };
    }
    set({
      activeDelivery: {
        ...activeDelivery,
        status: nextStatus,
      },
    });
    return { ok: true };
  },

  uploadLocation: async (coords) => {
    const { activeDelivery } = get();
    if (!activeDelivery || !getDeliveryDispatchApiBaseUrl()) return;
    const accessToken = usePartnerAuthStore.getState().accessToken;
    if (!accessToken) return;
    await deliveryDispatchService.uploadLocation(accessToken, activeDelivery.orderId, {
      ...coords,
      recordedAt: new Date().toISOString(),
    });
  },

  acceptOffer: (offer: DeliveryOffer) => {
    const authPartner = usePartnerAuthStore.getState().partner;
    if (!canPartnerGoOnDuty(authPartner?.accountStatus)) {
      set({ activeOffer: null });
      return;
    }
    set({
      activeOffer: null,
      activeDelivery: {
        orderId: offer.orderId,
        customerName: offer.dropCustomerName,
        pickupRestaurant: offer.pickupRestaurantName,
        pickupAddress: offer.pickupArea,
        dropAddress: offer.dropArea,
        payout: offer.payout,
        status: 'EN_ROUTE_PICKUP',
      },
    });
  },

  declineOffer: () => {
    set({ activeOffer: null });
  },

  completeDelivery: async (enteredOtp: string) => {
    const { activeDelivery, earningsHistory, profile, isDispatchActionInFlight } = get();
    if (isDispatchActionInFlight) {
      return {
        ok: false,
        code: 'BACKEND_UNAVAILABLE',
        message: 'Delivery completion is already in progress.',
      };
    }
    if (!activeDelivery) {
      return {
        ok: false,
        code: 'NO_ACTIVE_DELIVERY',
        message: 'No active delivery found.',
      };
    }

    const cleanedOtp = enteredOtp.trim();
    if (!/^\d{4}$/.test(cleanedOtp)) {
      return {
        ok: false,
        code: 'INVALID_OTP',
        message: 'Please enter a valid 4-digit delivery OTP.',
      };
    }
    if (!getDeliveryDispatchApiBaseUrl()) {
      return {
        ok: false,
        code: 'BACKEND_UNAVAILABLE',
        message: 'Delivery OTP verification backend is not configured yet.',
      };
    }

    const accessToken = usePartnerAuthStore.getState().accessToken;
    set({ isDispatchActionInFlight: true });
    try {
      const res = await deliveryDispatchService.completeOrder(
        accessToken,
        activeDelivery.orderId,
        cleanedOtp,
      );
      if (!res.ok) {
        set({ isDispatchActionInFlight: false });
        return {
          ok: false,
          code:
            res.code === 'REJECTED' || res.code === 'UNAUTHORIZED'
              ? 'INVALID_OTP'
              : 'BACKEND_UNAVAILABLE',
          message: res.message,
        };
      }

      const newHistoryItem: DeliveryHistoryItem = {
        orderId: `#${activeDelivery.orderId}`,
        time: 'Just now',
        date: 'Today',
        amount: activeDelivery.payout,
        pickup: activeDelivery.pickupRestaurant,
        drop: activeDelivery.dropAddress,
        status: 'COMPLETED',
      };

      set((s) => ({
        _assignmentRequestSeq: (s._assignmentRequestSeq ?? 0) + 1,
        _offersRequestSeq: (s._offersRequestSeq ?? 0) + 1,
        activeDelivery: null,
        isDispatchActionInFlight: false,
        earningsHistory: [newHistoryItem, ...earningsHistory],
        profile: profile
          ? {
              ...profile,
              totalEarningsToday: profile.totalEarningsToday + activeDelivery.payout,
              totalDeliveriesToday: profile.totalDeliveriesToday + 1,
            }
          : null,
      }));

      void stopBackgroundDeliveryTracking();
      await get().refreshActiveAssignment();
      await get().fetchAvailableOffers({ silent: true });
      return { ok: true };
    } catch (err) {
      set({ isDispatchActionInFlight: false });
      return {
        ok: false,
        code: 'BACKEND_UNAVAILABLE',
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to verify delivery OTP right now.',
      };
    }
  },
}));
