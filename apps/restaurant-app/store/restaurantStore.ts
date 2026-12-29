import { create } from 'zustand';
import {
  MenuItem,
  MOCK_RESTAURANT_ANALYTICS,
  MOCK_RESTAURANT_MENU,
  MOCK_RESTAURANT_ORDERS,
  MOCK_RESTAURANT_PARTNER,
  MOCK_RESTAURANT_PAYOUTS,
  MOCK_RESTAURANT_REVIEWS,
  RestaurantAnalyticsSummary,
  RestaurantPartnerOrder,
  RestaurantPartnerProfile,
  RestaurantPayoutRecord,
  RestaurantReviewRecord,
} from '@zisti/shared';
import {
  getRestaurantAuthApiBaseUrl,
  restaurantAuthService,
  type RestaurantAuthResult,
} from '../services/restaurantAuthService';
import { restaurantProfileService } from '../services/restaurantProfileService';
import { restaurantMenuService } from '../services/restaurantMenuService';
import { restaurantOrderService } from '../services/restaurantOrderService';
import {
  type CloudPayoutSummary,
  deriveAnalyticsFromServerData,
  restaurantInsightsService,
} from '../services/restaurantInsightsService';
import {
  clearRestaurantSession,
  loadRestaurantSession,
  saveRestaurantSession,
  type RestaurantApprovalStatus,
} from '../services/restaurantSessionStorage';
import type { RestaurantRegistrationData } from '../utils/restaurantAuthValidation';

interface NewDishInput {
  name: string;
  description: string;
  price: number;
  isVeg: boolean;
  category: string;
  isAvailable: boolean;
  imageUrl?: string;
}

interface RestaurantStoreState {
  isAuthenticated: boolean;
  isSessionRestored: boolean;
  isAuthLoading: boolean;
  isProfileLoading: boolean;
  isProfileSaving: boolean;
  profileError: string | null;
  isMenuLoading: boolean;
  isMenuSaving: boolean;
  menuError: string | null;
  isOrdersLoading: boolean;
  ordersError: string | null;
  _ordersRequestSeq?: number;
  processingOrderIds: Record<string, boolean>;
  payoutSummary: CloudPayoutSummary | null;
  isPayoutsLoading: boolean;
  payoutsError: string | null;
  isReviewsLoading: boolean;
  reviewsError: string | null;
  isStatusUpdating: boolean;
  statusError: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  emailVerified: boolean;
  registrationStatus: RestaurantApprovalStatus;
  rejectionReason: string | null;
  authError: string | null;
  pendingEmail: string;

  partner: RestaurantPartnerProfile;
  orders: RestaurantPartnerOrder[];
  menu: MenuItem[];
  payouts: RestaurantPayoutRecord[];
  reviews: RestaurantReviewRecord[];
  analytics: RestaurantAnalyticsSummary;
  baselineCompletedOrders: number;

  restoreSession: () => Promise<void>;
  loginWithCredentials: (
    identifier: string,
    password: string,
  ) => Promise<RestaurantAuthResult<{ registrationStatus: RestaurantApprovalStatus; emailVerified: boolean }>>;
  registerOwnerAccount: (params: {
    ownerName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<RestaurantAuthResult<{ emailVerified: boolean }>>;
  verifyOwnerEmail: (token: string) => Promise<RestaurantAuthResult<{ verified: boolean }>>;
  resendVerification: (email: string) => Promise<RestaurantAuthResult<{ message?: string }>>;
  requestPasswordResetEmail: (email: string) => Promise<RestaurantAuthResult<{ message?: string }>>;
  confirmPasswordReset: (params: {
    token: string;
    newPassword: string;
  }) => Promise<RestaurantAuthResult<{ message?: string }>>;
  submitRestaurantRegistration: (
    data: RestaurantRegistrationData,
  ) => Promise<RestaurantAuthResult<{ registrationStatus: RestaurantApprovalStatus }>>;
  refreshRegistrationStatus: () => Promise<void>;
  loadMyRestaurantProfile: () => Promise<void>;
  saveMyRestaurantProfile: (
    updates: Partial<
      Pick<
        RestaurantPartnerProfile,
        | 'name'
        | 'ownerName'
        | 'phone'
        | 'email'
        | 'area'
        | 'city'
        | 'cuisines'
        | 'prepTimeMins'
        | 'openingHours'
        | 'closingHours'
        | 'busyMode'
        | 'autoAcceptOrders'
        | 'soundAlertsEnabled'
      >
    >
  ) => Promise<RestaurantAuthResult<RestaurantPartnerProfile>>;
  refreshAuthTokens: () => Promise<string | null>;
  clearAuthError: () => void;
  logoutPartner: () => Promise<void>;
  toggleOnline: () => Promise<RestaurantAuthResult<{ isOnline: boolean }>>;
  loadPayoutSummary: () => Promise<void>;
  loadRestaurantReviews: () => Promise<void>;
  updatePartnerSettings: (
    updates: Partial<
      Pick<
        RestaurantPartnerProfile,
        | 'name'
        | 'ownerName'
        | 'phone'
        | 'email'
        | 'area'
        | 'city'
        | 'prepTimeMins'
        | 'openingHours'
        | 'closingHours'
        | 'busyMode'
        | 'autoAcceptOrders'
        | 'soundAlertsEnabled'
      >
    >
  ) => void;

  loadMyOrders: (options?: { silent?: boolean }) => Promise<void>;
  acceptOrder: (orderId: string) => Promise<RestaurantAuthResult<RestaurantPartnerOrder>>;
  rejectOrder: (
    orderId: string,
    reason?: string,
  ) => Promise<RestaurantAuthResult<RestaurantPartnerOrder>>;
  advanceOrderStage: (
    orderId: string,
  ) => Promise<RestaurantAuthResult<RestaurantPartnerOrder>>;

  toggleDishAvailability: (dishId: string) => Promise<RestaurantAuthResult<MenuItem>>;
  loadMyMenu: () => Promise<void>;
  addDish: (input: NewDishInput) => Promise<RestaurantAuthResult<MenuItem>>;
  updateDish: (
    dishId: string,
    updates: Partial<MenuItem>,
  ) => Promise<RestaurantAuthResult<MenuItem>>;
  deleteDish: (dishId: string) => Promise<RestaurantAuthResult<{ deletedId: string }>>;

  replyToReview: (reviewId: string, reply: string) => void;
}

const EMPTY_ANALYTICS_SUMMARY: RestaurantAnalyticsSummary = {
  todayRevenue: 0,
  weekRevenue: 0,
  monthRevenue: 0,
  avgOrderValue: 0,
  acceptanceRate: 0,
  avgPrepMins: 0,
  topDishes: [],
  hourlyOrders: [],
};

const EMPTY_PARTNER_PROFILE: RestaurantPartnerProfile = {
  id: '',
  name: '',
  ownerName: '',
  phone: '',
  email: '',
  area: '',
  city: '',
  cuisines: [],
  rating: 0,
  ratingCount: '0',
  isOnline: false,
  prepTimeMins: 25,
  openingHours: '09:00 AM',
  closingHours: '11:00 PM',
  busyMode: false,
  autoAcceptOrders: false,
  soundAlertsEnabled: true,
  avatarUrl: '',
};

const isDevUnconfigured =
  typeof __DEV__ !== 'undefined' && __DEV__ && !getRestaurantAuthApiBaseUrl();

export const useRestaurantStore = create<RestaurantStoreState>((set, get) => ({
  isAuthenticated: false,
  isSessionRestored: false,
  isAuthLoading: false,
  isProfileLoading: false,
  isProfileSaving: false,
  profileError: null,
  isMenuLoading: false,
  isMenuSaving: false,
  menuError: null,
  isOrdersLoading: false,
  ordersError: null,
  processingOrderIds: {},
  payoutSummary: null,
  isPayoutsLoading: false,
  payoutsError: null,
  isReviewsLoading: false,
  reviewsError: null,
  isStatusUpdating: false,
  statusError: null,
  accessToken: null,
  refreshToken: null,
  emailVerified: false,
  registrationStatus: 'NOT_SUBMITTED',
  rejectionReason: null,
  authError: null,
  pendingEmail: '',

  partner: isDevUnconfigured ? MOCK_RESTAURANT_PARTNER : EMPTY_PARTNER_PROFILE,
  orders: isDevUnconfigured ? MOCK_RESTAURANT_ORDERS : [],
  menu: isDevUnconfigured ? MOCK_RESTAURANT_MENU : [],
  payouts: isDevUnconfigured ? MOCK_RESTAURANT_PAYOUTS : [],
  reviews: isDevUnconfigured ? MOCK_RESTAURANT_REVIEWS : [],
  analytics: isDevUnconfigured
    ? MOCK_RESTAURANT_ANALYTICS
    : EMPTY_ANALYTICS_SUMMARY,
  baselineCompletedOrders: isDevUnconfigured ? 8 : 0,

  clearAuthError: () => set({ authError: null }),

  restoreSession: async () => {
    try {
      const stored = await loadRestaurantSession();
      if (!stored) {
        set({
          isAuthenticated: false,
          accessToken: null,
          refreshToken: null,
          isSessionRestored: true,
        });
        return;
      }

      if (getRestaurantAuthApiBaseUrl()) {
        const meRes = await restaurantAuthService.fetchMe({
          accessToken: stored.accessToken,
        });
        if (!meRes.ok && meRes.errorCode === 'UNAUTHORIZED') {
          await clearRestaurantSession();
          set({
            isAuthenticated: false,
            accessToken: null,
            refreshToken: null,
            emailVerified: false,
            registrationStatus: 'NOT_SUBMITTED',
            partner: EMPTY_PARTNER_PROFILE,
            isSessionRestored: true,
          });
          return;
        }
      }

      set({
        isAuthenticated: true,
        accessToken: stored.accessToken,
        refreshToken: stored.refreshToken ?? null,
        emailVerified: stored.emailVerified,
        registrationStatus: stored.registrationStatus,
        partner: stored.partner,
        pendingEmail: stored.partner.email || '',
        isSessionRestored: true,
      });

      if (getRestaurantAuthApiBaseUrl()) {
        void get().refreshRegistrationStatus();
      }
    } catch {
      set({
        isAuthenticated: false,
        accessToken: null,
        refreshToken: null,
        isSessionRestored: true,
      });
    }
  },

  loginWithCredentials: async (identifier, password) => {
    set({ isAuthLoading: true, authError: null });
    try {
      const res = await restaurantAuthService.login({ identifier, password });
      if (!res.ok) {
        set({ authError: res.message, isAuthLoading: false });
        return res as RestaurantAuthResult<never>;
      }
      let {
        accessToken,
        refreshToken,
        expiresAt,
        partner,
        emailVerified = true,
        registrationStatus = 'PENDING_REVIEW',
      } = res.data;

      const statusRes = await restaurantAuthService.fetchRegistrationStatus({
        accessToken,
      });
      if (statusRes.ok) {
        registrationStatus = statusRes.data.registrationStatus;
        if (statusRes.data.partner) {
          partner = { ...partner, ...statusRes.data.partner };
        }
      }

      await saveRestaurantSession({
        accessToken,
        refreshToken,
        expiresAt,
        emailVerified,
        registrationStatus,
        partner,
      });

      set({
        isAuthenticated: true,
        accessToken,
        refreshToken: refreshToken ?? null,
        emailVerified,
        registrationStatus,
        partner,
        pendingEmail: partner.email || '',
        authError: null,
        isAuthLoading: false,
      });
      return { ok: true, data: { registrationStatus, emailVerified } };
    } catch {
      const msg = 'Unable to sign in right now. Please try again.';
      set({ authError: msg, isAuthLoading: false });
      return { ok: false, errorCode: 'NETWORK_ERROR', message: msg };
    }
  },

  registerOwnerAccount: async (params) => {
    set({ isAuthLoading: true, authError: null, pendingEmail: params.email });
    try {
      const res = await restaurantAuthService.registerOwner(params);
      if (!res.ok) {
        set({ authError: res.message, isAuthLoading: false });
        return res as RestaurantAuthResult<never>;
      }
      const {
        accessToken,
        refreshToken,
        expiresAt,
        partner,
        emailVerified = false,
        registrationStatus = 'NOT_SUBMITTED',
      } = res.data;

      if (accessToken && partner) {
        await saveRestaurantSession({
          accessToken,
          refreshToken,
          expiresAt,
          emailVerified,
          registrationStatus,
          partner,
        });
      }

      set({
        isAuthenticated: Boolean(accessToken),
        accessToken: accessToken || null,
        refreshToken: refreshToken ?? null,
        emailVerified,
        registrationStatus,
        ...(partner ? { partner } : {}),
        pendingEmail: params.email,
        isAuthLoading: false,
      });
      return { ok: true, data: { emailVerified }, message: res.message };
    } catch {
      const msg = 'Unable to create account right now. Please retry.';
      set({ authError: msg, isAuthLoading: false });
      return { ok: false, errorCode: 'NETWORK_ERROR', message: msg };
    }
  },

  verifyOwnerEmail: async (token) => {
    set({ isAuthLoading: true, authError: null });
    const res = await restaurantAuthService.verifyEmail({ token });
    if (!res.ok) {
      set({ authError: res.message, isAuthLoading: false });
      return res;
    }
    set({ emailVerified: Boolean(res.data.verified), isAuthLoading: false });
    const state = get();
    if (state.accessToken) {
      await saveRestaurantSession({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken ?? undefined,
        emailVerified: Boolean(res.data.verified),
        registrationStatus: state.registrationStatus,
        partner: state.partner,
      });
    }
    return { ok: true, data: { verified: Boolean(res.data.verified) } };
  },

  resendVerification: async (email) => {
    set({ isAuthLoading: true, authError: null });
    const res = await restaurantAuthService.resendVerificationEmail({
      email,
      accessToken: get().accessToken ?? undefined,
    });
    if (!res.ok) {
      set({ authError: res.message, isAuthLoading: false });
      return res;
    }
    set({ isAuthLoading: false });
    return { ok: true, data: res.data, message: res.message };
  },

  requestPasswordResetEmail: async (email) => {
    set({ isAuthLoading: true, authError: null });
    const res = await restaurantAuthService.forgotPassword({ email });
    if (!res.ok) {
      set({ authError: res.message, isAuthLoading: false });
      return res;
    }
    set({ isAuthLoading: false });
    return { ok: true, data: res.data, message: res.message };
  },

  confirmPasswordReset: async (params) => {
    set({ isAuthLoading: true, authError: null });
    const res = await restaurantAuthService.resetPassword(params);
    if (!res.ok) {
      set({ authError: res.message, isAuthLoading: false });
      return res;
    }
    set({ isAuthLoading: false });
    return { ok: true, data: res.data, message: res.message };
  },

  submitRestaurantRegistration: async (data) => {
    if (get().isAuthLoading) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Registration submission is already in progress.',
      };
    }
    const token = get().accessToken ?? undefined;
    set({ isAuthLoading: true, authError: null });
    const res = await restaurantAuthService.submitRegistration({
      accessToken: token,
      data,
    });
    if (!res.ok) {
      set({ authError: res.message, isAuthLoading: false });
      return res;
    }
    const nextStatus = res.data.registrationStatus ?? 'PENDING_REVIEW';
    const nextPartner = res.data.partner ?? get().partner;
    if (token) {
      await saveRestaurantSession({
        accessToken: token,
        refreshToken: get().refreshToken ?? undefined,
        emailVerified: get().emailVerified,
        registrationStatus: nextStatus,
        partner: nextPartner,
      });
    }
    set({
      registrationStatus: nextStatus,
      partner: nextPartner,
      isAuthLoading: false,
    });
    return { ok: true, data: { registrationStatus: nextStatus } };
  },

  refreshRegistrationStatus: async () => {
    const token = get().accessToken;
    if (!token) return;
    const res = await restaurantAuthService.fetchRegistrationStatus({
      accessToken: token,
    });
    if (!res.ok) {
      if (res.errorCode === 'UNAUTHORIZED') {
        await get().logoutPartner();
      }
      return;
    }
    const nextPartner = res.data.partner
      ? { ...get().partner, ...res.data.partner }
      : get().partner;
    await saveRestaurantSession({
      accessToken: token,
      refreshToken: get().refreshToken ?? undefined,
      emailVerified: get().emailVerified,
      registrationStatus: res.data.registrationStatus,
      partner: nextPartner,
    });
    set({
      registrationStatus: res.data.registrationStatus,
      rejectionReason: res.data.rejectionReason ?? null,
      partner: nextPartner,
    });
  },

  loadMyRestaurantProfile: async () => {
    const token = get().accessToken;
    if (!token || !getRestaurantAuthApiBaseUrl()) return;
    set({ isProfileLoading: true, profileError: null });
    const res = await restaurantProfileService.fetchMyRestaurant(
      token,
      get().partner,
    );
    if (!res.ok) {
      set({ isProfileLoading: false, profileError: res.message });
      if (res.errorCode === 'UNAUTHORIZED') {
        await get().logoutPartner();
      }
      return;
    }
    await saveRestaurantSession({
      accessToken: token,
      refreshToken: get().refreshToken ?? undefined,
      emailVerified: get().emailVerified,
      registrationStatus: get().registrationStatus,
      partner: res.data,
    });
    set({
      partner: res.data,
      isProfileLoading: false,
      profileError: null,
    });
  },

  saveMyRestaurantProfile: async (updates) => {
    const token = get().accessToken;
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Please sign in to update your restaurant profile.',
      };
    }
    if (!getRestaurantAuthApiBaseUrl()) {
      if (__DEV__) {
        set((state) => ({
          partner: { ...state.partner, ...updates },
        }));
        return { ok: true, data: get().partner };
      }
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Restaurant profile service is not configured yet.',
      };
    }
    set({ isProfileSaving: true, profileError: null });
    const res = await restaurantProfileService.updateMyRestaurant(
      token,
      updates,
      get().partner,
    );
    if (!res.ok) {
      set({ isProfileSaving: false, profileError: res.message });
      return res;
    }
    await saveRestaurantSession({
      accessToken: token,
      refreshToken: get().refreshToken ?? undefined,
      emailVerified: get().emailVerified,
      registrationStatus: get().registrationStatus,
      partner: res.data,
    });
    set({
      partner: res.data,
      isProfileSaving: false,
      profileError: null,
    });
    return res;
  },

  refreshAuthTokens: async () => {
    const rt = get().refreshToken;
    if (!rt) return null;
    const res = await restaurantAuthService.refreshSession({ refreshToken: rt });
    if (!res.ok) {
      await get().logoutPartner();
      return null;
    }
    await saveRestaurantSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? rt,
      expiresAt: res.data.expiresAt,
      emailVerified: res.data.emailVerified ?? get().emailVerified,
      registrationStatus: res.data.registrationStatus ?? get().registrationStatus,
      partner: res.data.partner ?? get().partner,
    });
    set({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? rt,
      isAuthenticated: true,
    });
    return res.data.accessToken;
  },

  logoutPartner: async () => {
    const token = get().accessToken;
    if (token) {
      void restaurantAuthService.logout({ accessToken: token });
    }
    await clearRestaurantSession();
    set({
      isAuthenticated: false,
      accessToken: null,
      refreshToken: null,
      emailVerified: false,
      registrationStatus: 'NOT_SUBMITTED',
      rejectionReason: null,
      authError: null,
    });
  },

  toggleOnline: async () => {
    if (get().isStatusUpdating) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Status update already in progress.',
      };
    }
    const nextOnline = !get().partner.isOnline;
    if (!getRestaurantAuthApiBaseUrl()) {
      if (__DEV__) {
        set((state) => ({
          partner: { ...state.partner, isOnline: nextOnline },
        }));
        return { ok: true, data: { isOnline: nextOnline } };
      }
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Availability service is not configured yet.',
      };
    }
    const token = get().accessToken;
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Please sign in to update restaurant availability.',
      };
    }
    set({ isStatusUpdating: true, statusError: null });
    const res = await restaurantInsightsService.updateRestaurantStatus(
      token,
      nextOnline,
    );
    if (!res.ok) {
      set({ isStatusUpdating: false, statusError: res.message });
      return res;
    }
    set((state) => ({
      partner: { ...state.partner, isOnline: res.data.isOnline },
      isStatusUpdating: false,
      statusError: null,
    }));
    void get().loadMyRestaurantProfile();
    return res;
  },

  loadPayoutSummary: async () => {
    const token = get().accessToken;
    if (!token || !getRestaurantAuthApiBaseUrl()) return;
    set({ isPayoutsLoading: true, payoutsError: null });
    const res = await restaurantInsightsService.fetchPayoutSummary(token);
    if (!res.ok) {
      set({ isPayoutsLoading: false, payoutsError: res.message });
      if (res.errorCode === 'UNAUTHORIZED') {
        await get().logoutPartner();
      }
      return;
    }
    set((state) => ({
      payoutSummary: res.data,
      payouts: res.data.history,
      analytics: deriveAnalyticsFromServerData(state.orders, res.data),
      isPayoutsLoading: false,
      payoutsError: null,
    }));
  },

  loadRestaurantReviews: async () => {
    const token = get().accessToken;
    const restaurantId = get().partner.id;
    if (!getRestaurantAuthApiBaseUrl()) return;
    if (!restaurantId) {
      await get().loadMyRestaurantProfile();
    }
    const targetId = get().partner.id;
    if (!targetId) {
      set({ reviewsError: 'Restaurant ID unavailable.' });
      return;
    }
    set({ isReviewsLoading: true, reviewsError: null });
    const res = await restaurantInsightsService.fetchRestaurantReviews(
      token,
      targetId,
    );
    if (!res.ok) {
      set({ isReviewsLoading: false, reviewsError: res.message });
      if (res.errorCode === 'UNAUTHORIZED') {
        await get().logoutPartner();
      }
      return;
    }
    set({ reviews: res.data, isReviewsLoading: false, reviewsError: null });
  },

  updatePartnerSettings: (updates) =>
    set((state) => ({
      partner: {
        ...state.partner,
        ...updates,
      },
    })),

  loadMyOrders: async (options) => {
    const token = get().accessToken;
    if (!token || !getRestaurantAuthApiBaseUrl()) return;
    const seq = (get()._ordersRequestSeq ?? 0) + 1;
    const silent = Boolean(options?.silent) && get().orders.length > 0;
    set({
      _ordersRequestSeq: seq,
      ...(silent ? {} : { isOrdersLoading: true }),
      ordersError: null,
    });
    try {
      const res = await restaurantOrderService.fetchMyOrders(token);
      if (seq !== get()._ordersRequestSeq) {
        return;
      }
      if (!res.ok) {
        set({ isOrdersLoading: false, ordersError: res.message });
        if (res.errorCode === 'UNAUTHORIZED') {
          await get().logoutPartner();
        }
        return;
      }
      set((state) => ({
        orders: res.data,
        analytics: deriveAnalyticsFromServerData(res.data, state.payoutSummary),
        isOrdersLoading: false,
        ordersError: null,
      }));
    } catch (err) {
      if (seq !== get()._ordersRequestSeq) {
        return;
      }
      set({
        isOrdersLoading: false,
        ordersError:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to load orders right now.',
      });
    }
  },

  acceptOrder: async (orderId) => {
    if (get().processingOrderIds[orderId]) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Order update already in progress.',
      };
    }
    const target = get().orders.find((o) => o.id === orderId);
    if (!target || target.stage !== 'INCOMING') {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Order is no longer awaiting acceptance.',
      };
    }

    if (!getRestaurantAuthApiBaseUrl()) {
      if (__DEV__) {
        const updated: RestaurantPartnerOrder = { ...target, stage: 'PREPARING' };
        set((state) => ({
          orders: state.orders.map((o) => (o.id === orderId ? updated : o)),
        }));
        return { ok: true, data: updated };
      }
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Orders service is not configured yet.',
      };
    }

    const token = get().accessToken;
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Please sign in to accept orders.',
      };
    }

    set((s) => ({
      processingOrderIds: { ...s.processingOrderIds, [orderId]: true },
      ordersError: null,
    }));
    try {
      const res = await restaurantOrderService.updateOrderStatus(
        token,
        orderId,
        'ACCEPTED',
      );
      set((s) => {
        const nextLocks = { ...s.processingOrderIds };
        delete nextLocks[orderId];
        if (!res.ok) {
          return { processingOrderIds: nextLocks, ordersError: res.message };
        }
        return {
          _ordersRequestSeq: (s._ordersRequestSeq ?? 0) + 1,
          processingOrderIds: nextLocks,
          orders: s.orders.map((o) => (o.id === orderId ? res.data : o)),
        };
      });
      if (res.ok) {
        await get().loadMyOrders({ silent: true });
      } else if (res.errorCode === 'UNAUTHORIZED') {
        await get().logoutPartner();
      }
      return res;
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to accept order right now.';
      set((s) => {
        const nextLocks = { ...s.processingOrderIds };
        delete nextLocks[orderId];
        return { processingOrderIds: nextLocks, ordersError: message };
      });
      return { ok: false, errorCode: 'NETWORK_ERROR', message };
    }
  },

  rejectOrder: async (orderId, reason = 'Kitchen busy / item out of stock') => {
    if (get().processingOrderIds[orderId]) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Order update already in progress.',
      };
    }
    const target = get().orders.find((o) => o.id === orderId);
    if (!target || target.stage !== 'INCOMING') {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Order can no longer be rejected.',
      };
    }

    if (!getRestaurantAuthApiBaseUrl()) {
      if (__DEV__) {
        const updated: RestaurantPartnerOrder = {
          ...target,
          stage: 'CANCELLED',
          rejectionReason: reason,
        };
        set((state) => ({
          orders: state.orders.map((o) => (o.id === orderId ? updated : o)),
        }));
        return { ok: true, data: updated };
      }
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Orders service is not configured yet.',
      };
    }

    const token = get().accessToken;
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Please sign in to reject orders.',
      };
    }

    set((s) => ({
      processingOrderIds: { ...s.processingOrderIds, [orderId]: true },
      ordersError: null,
    }));
    try {
      const res = await restaurantOrderService.updateOrderStatus(
        token,
        orderId,
        'CANCELLED',
        reason,
      );
      set((s) => {
        const nextLocks = { ...s.processingOrderIds };
        delete nextLocks[orderId];
        if (!res.ok) {
          return { processingOrderIds: nextLocks, ordersError: res.message };
        }
        return {
          _ordersRequestSeq: (s._ordersRequestSeq ?? 0) + 1,
          processingOrderIds: nextLocks,
          orders: s.orders.map((o) => (o.id === orderId ? res.data : o)),
        };
      });
      if (res.ok) {
        await get().loadMyOrders({ silent: true });
      } else if (res.errorCode === 'UNAUTHORIZED') {
        await get().logoutPartner();
      }
      return res;
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to reject order right now.';
      set((s) => {
        const nextLocks = { ...s.processingOrderIds };
        delete nextLocks[orderId];
        return { processingOrderIds: nextLocks, ordersError: message };
      });
      return { ok: false, errorCode: 'NETWORK_ERROR', message };
    }
  },

  advanceOrderStage: async (orderId) => {
    if (get().processingOrderIds[orderId]) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Order update already in progress.',
      };
    }
    const target = get().orders.find((o) => o.id === orderId);
    if (
      !target ||
      (target.stage !== 'PREPARING' && target.stage !== 'READY_FOR_PICKUP')
    ) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Invalid order stage transition.',
      };
    }

    if (!getRestaurantAuthApiBaseUrl()) {
      if (__DEV__) {
        let addedRevenue = 0;
        const nextStage =
          target.stage === 'PREPARING' ? 'READY_FOR_PICKUP' : 'COMPLETED';
        if (nextStage === 'COMPLETED') addedRevenue = target.amount;
        const updated: RestaurantPartnerOrder = { ...target, stage: nextStage };
        set((state) => ({
          orders: state.orders.map((o) => (o.id === orderId ? updated : o)),
          analytics:
            addedRevenue > 0
              ? {
                  ...state.analytics,
                  todayRevenue: state.analytics.todayRevenue + addedRevenue,
                  weekRevenue: state.analytics.weekRevenue + addedRevenue,
                }
              : state.analytics,
        }));
        return { ok: true, data: updated };
      }
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Orders service is not configured yet.',
      };
    }

    const token = get().accessToken;
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Please sign in to update order status.',
      };
    }

    set((s) => ({
      processingOrderIds: { ...s.processingOrderIds, [orderId]: true },
      ordersError: null,
    }));

    try {
      // Advance PREPARING / READY_FOR_PICKUP via status -> OUT_FOR_DELIVERY so it succeeds
      // on both the current cloud OrderStatus enum and the inventory-enabled backend without
      // requiring pickupOtp in the restaurant handover button.
      const res = await restaurantOrderService.updateOrderStatus(
        token,
        orderId,
        'OUT_FOR_DELIVERY',
      );

      set((s) => {
        const nextLocks = { ...s.processingOrderIds };
        delete nextLocks[orderId];
        if (!res.ok) {
          return { processingOrderIds: nextLocks, ordersError: res.message };
        }
        return {
          _ordersRequestSeq: (s._ordersRequestSeq ?? 0) + 1,
          processingOrderIds: nextLocks,
          orders: s.orders.map((o) => (o.id === orderId ? res.data : o)),
        };
      });
      if (res.ok) {
        await get().loadMyOrders({ silent: true });
      } else if (res.errorCode === 'UNAUTHORIZED') {
        await get().logoutPartner();
      }
      return res;
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to update order stage right now.';
      set((s) => {
        const nextLocks = { ...s.processingOrderIds };
        delete nextLocks[orderId];
        return { processingOrderIds: nextLocks, ordersError: message };
      });
      return { ok: false, errorCode: 'NETWORK_ERROR', message };
    }
  },

  loadMyMenu: async () => {
    const token = get().accessToken;
    if (!token || !getRestaurantAuthApiBaseUrl()) return;
    set({ isMenuLoading: true, menuError: null });
    const res = await restaurantMenuService.fetchMyMenu(token);
    if (!res.ok) {
      set({ isMenuLoading: false, menuError: res.message });
      if (res.errorCode === 'UNAUTHORIZED') {
        await get().logoutPartner();
      }
      return;
    }
    set({ menu: res.data, isMenuLoading: false, menuError: null });
  },

  toggleDishAvailability: async (dishId) => {
    const target = get().menu.find((item) => item.id === dishId);
    if (!target) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Dish not found.',
      };
    }
    const nextAvailable = !target.isAvailable;
    const token = get().accessToken;
    if (!getRestaurantAuthApiBaseUrl()) {
      if (__DEV__) {
        set((state) => ({
          menu: state.menu.map((item) =>
            item.id === dishId ? { ...item, isAvailable: nextAvailable } : item
          ),
        }));
        return { ok: true, data: { ...target, isAvailable: nextAvailable } };
      }
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Menu service is not configured yet.',
      };
    }
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Please sign in to update dish availability.',
      };
    }
    const res = await restaurantMenuService.updateDish(token, dishId, {
      isAvailable: nextAvailable,
    });
    if (!res.ok) {
      set({ menuError: res.message });
      return res;
    }
    set((state) => ({
      menu: state.menu.map((item) => (item.id === dishId ? res.data : item)),
      menuError: null,
    }));
    return res;
  },

  addDish: async (input) => {
    if (get().isMenuSaving) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'A dish update is already in progress.',
      };
    }
    const token = get().accessToken;
    if (!getRestaurantAuthApiBaseUrl()) {
      if (__DEV__) {
        const newDish: MenuItem = {
          id: `item-${Date.now()}`,
          name: input.name.trim(),
          description:
            input.description.trim() || 'Freshly prepared signature dish from our kitchen.',
          price: Math.max(1, Math.round(input.price)),
          isVeg: input.isVeg,
          rating: 4.7,
          imageUrl: input.imageUrl?.trim() || '',
          category: input.category || 'Recommended',
          isAvailable: input.isAvailable,
        };
        set((state) => ({ menu: [newDish, ...state.menu] }));
        return { ok: true, data: newDish };
      }
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Menu service is not configured yet.',
      };
    }
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Please sign in to add dishes.',
      };
    }
    set({ isMenuSaving: true, menuError: null });
    const res = await restaurantMenuService.createDish(token, input);
    if (!res.ok) {
      set({ isMenuSaving: false, menuError: res.message });
      return res;
    }
    set((state) => ({
      menu: [res.data, ...state.menu.filter((i) => i.id !== res.data.id)],
      isMenuSaving: false,
      menuError: null,
    }));
    void get().loadMyMenu();
    return res;
  },

  updateDish: async (dishId, updates) => {
    if (get().isMenuSaving) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'A dish update is already in progress.',
      };
    }
    const token = get().accessToken;
    if (!getRestaurantAuthApiBaseUrl()) {
      if (__DEV__) {
        let updatedItem: MenuItem | undefined;
        set((state) => ({
          menu: state.menu.map((item) => {
            if (item.id !== dishId) return item;
            updatedItem = { ...item, ...updates };
            return updatedItem;
          }),
        }));
        if (!updatedItem) {
          return {
            ok: false,
            errorCode: 'VALIDATION_ERROR',
            message: 'Dish not found.',
          };
        }
        return { ok: true, data: updatedItem };
      }
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Menu service is not configured yet.',
      };
    }
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Please sign in to update dishes.',
      };
    }
    set({ isMenuSaving: true, menuError: null });
    const res = await restaurantMenuService.updateDish(token, dishId, updates);
    if (!res.ok) {
      set({ isMenuSaving: false, menuError: res.message });
      return res;
    }
    set((state) => ({
      menu: state.menu.map((item) => (item.id === dishId ? res.data : item)),
      isMenuSaving: false,
      menuError: null,
    }));
    void get().loadMyMenu();
    return res;
  },

  deleteDish: async (dishId) => {
    if (get().isMenuSaving) {
      return {
        ok: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'A dish operation is already in progress.',
      };
    }
    const token = get().accessToken;
    if (!getRestaurantAuthApiBaseUrl()) {
      if (__DEV__) {
        set((state) => ({
          menu: state.menu.filter((item) => item.id !== dishId),
        }));
        return { ok: true, data: { deletedId: dishId } };
      }
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Menu service is not configured yet.',
      };
    }
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Please sign in to delete dishes.',
      };
    }
    set({ isMenuSaving: true, menuError: null });
    const res = await restaurantMenuService.deleteDish(token, dishId);
    if (!res.ok) {
      set({ isMenuSaving: false, menuError: res.message });
      return res;
    }
    set((state) => ({
      menu: state.menu.filter((item) => item.id !== dishId),
      isMenuSaving: false,
      menuError: null,
    }));
    void get().loadMyMenu();
    return res;
  },

  replyToReview: (reviewId, reply) => {
    if (getRestaurantAuthApiBaseUrl() || !__DEV__) {
      return;
    }
    set((state) => ({
      reviews: state.reviews.map((rev) =>
        rev.id === reviewId ? { ...rev, reply: reply.trim() } : rev
      ),
    }));
  },
}));
