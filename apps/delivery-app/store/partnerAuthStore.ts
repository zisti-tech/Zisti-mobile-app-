import { create } from 'zustand';
import {
  PartnerAuthActionResult,
  PartnerOtpSessionState,
  canRequestOtp,
  createEmptyPartnerOtpSession,
  isValidEmail,
  isValidOtpCode,
  normalizeIndianMobile,
  startPartnerOtpSession,
} from '../utils/partnerAuthValidation';
import {
  getPartnerAuthApiBaseUrl,
  partnerAuthService,
} from '../services/partnerAuthService';
import { registerApiAuthHooks } from '../services/apiClient';
import { unregisterCurrentPushToken } from '../services/pushNotificationService';
import { stopBackgroundDeliveryTracking } from '../services/backgroundLocationService';
import {
  PartnerUser,
  clearPartnerSession,
  loadPartnerSession,
  savePartnerSession,
} from '../services/partnerSessionStorage';

interface PartnerAuthState {
  partner: PartnerUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  isSessionRestored: boolean;
  isLoading: boolean;
  authError: string | null;
  tempPhone: string;
  tempName: string;
  tempEmail: string;
  otpSession: PartnerOtpSessionState;

  clearAuthError: () => void;
  loginAsGuest: () => void;
  restoreSession: () => Promise<void>;
  loginWithPassword: (
    identifier: string,
    password: string
  ) => Promise<PartnerAuthActionResult & { accountStatus?: PartnerUser['accountStatus'] }>;
  sendOtp: (phone: string, name?: string, email?: string) => Promise<PartnerAuthActionResult>;
  verifyOtp: (otp: string) => Promise<PartnerAuthActionResult>;
  register: (
    name: string,
    phone: string,
    email?: string,
    password?: string
  ) => Promise<PartnerAuthActionResult & { accountStatus?: PartnerUser['accountStatus'] }>;
  submitRiderApplication: (params: {
    name: string;
    phone: string;
    email?: string;
    vehicleType?: string;
    vehicleNumber?: string;
    city?: string;
    area?: string;
  }) => Promise<PartnerAuthActionResult & { accountStatus?: PartnerUser['accountStatus'] }>;
  requestRecovery: (identifier: string) => Promise<PartnerAuthActionResult>;
  refreshAccountStatus: () => Promise<PartnerAuthActionResult>;
  refreshSessionTokens: () => Promise<string | null>;
  logout: () => void;
}

export const usePartnerAuthStore = create<PartnerAuthState>((set, get) => ({
  partner: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isGuest: false,
  isSessionRestored: false,
  isLoading: false,
  authError: null,
  tempPhone: '',
  tempName: '',
  tempEmail: '',
  otpSession: createEmptyPartnerOtpSession(),

  clearAuthError: () => set({ authError: null }),

  loginAsGuest: () => {
    if (!__DEV__) return;
    set({
      partner: {
        id: 'guest',
        name: 'Guest Partner',
        phone: '',
        accountStatus: 'APPROVED',
      },
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isGuest: true,
      authError: null,
    });
  },

  restoreSession: async () => {
    try {
      const stored = await loadPartnerSession();
      if (!stored) {
        set({
          partner: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isSessionRestored: true,
        });
        return;
      }

      if (getPartnerAuthApiBaseUrl()) {
        const statusRes = await partnerAuthService.fetchPartnerAccountStatus({
          accessToken: stored.accessToken,
        });
        if (!statusRes.ok && statusRes.errorCode === 'UNAUTHORIZED') {
          await clearPartnerSession();
          set({
            partner: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
            isSessionRestored: true,
          });
          return;
        }
        const activePartner = statusRes.ok ? statusRes.data.partner : stored.partner;
        if (statusRes.ok) {
          await savePartnerSession({
            accessToken: stored.accessToken,
            refreshToken: stored.refreshToken,
            expiresAt: stored.expiresAt,
            partner: activePartner,
          });
        }
        set({
          partner: activePartner,
          accessToken: stored.accessToken,
          refreshToken: stored.refreshToken ?? null,
          isAuthenticated: true,
          isSessionRestored: true,
          authError: null,
        });
        return;
      }

      set({
        partner: stored.partner,
        accessToken: stored.accessToken,
        refreshToken: stored.refreshToken ?? null,
        isAuthenticated: true,
        isSessionRestored: true,
        authError: null,
      });
    } catch {
      set({
        partner: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isSessionRestored: true,
      });
    }
  },

  loginWithPassword: async (identifier, password) => {
    if (get().isLoading) {
      return {
        ok: false,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: 'Sign in is already in progress.',
      };
    }
    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      const msg = 'Please enter your email or mobile number and password.';
      set({ authError: msg });
      return { ok: false, errorCode: 'UNAUTHORIZED', message: msg };
    }

    set({ isLoading: true, authError: null });
    const loginRes = await partnerAuthService.loginWithCredentials({
      identifier: trimmedIdentifier,
      password,
    });
    if (!loginRes.ok) {
      set({ isLoading: false, authError: loginRes.message });
      return {
        ok: false,
        errorCode: loginRes.errorCode,
        message: loginRes.message,
        retryable: loginRes.retryable,
      };
    }

    let partner = loginRes.data.partner;
    const profileRes = await partnerAuthService.fetchRiderProfile({
      accessToken: loginRes.data.accessToken,
      fallbackUser: {
        id: partner.id,
        name: partner.name,
        phone: partner.phone,
        email: partner.email,
        role: 'RIDER',
      },
    });
    if (profileRes.ok) {
      partner = profileRes.data.partner;
    }

    await savePartnerSession({
      accessToken: loginRes.data.accessToken,
      refreshToken: loginRes.data.refreshToken,
      expiresAt: loginRes.data.expiresAt,
      partner,
    });

    set({
      partner,
      accessToken: loginRes.data.accessToken,
      refreshToken: loginRes.data.refreshToken ?? null,
      isAuthenticated: true,
      isGuest: false,
      isLoading: false,
      authError: null,
    });
    return { ok: true, accountStatus: partner.accountStatus };
  },

  sendOtp: async (phone, name = '', email = '') => {
    if (get().isLoading) {
      return {
        ok: false,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: 'OTP request is already in progress.',
      };
    }

    const normalizedPhone = normalizeIndianMobile(phone);
    if (!normalizedPhone) {
      const msg =
        'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_PHONE', message: msg };
    }

    const cooldownCheck = canRequestOtp(get().otpSession, normalizedPhone, Date.now());
    if (!cooldownCheck.allowed) {
      set({ authError: cooldownCheck.message });
      return {
        ok: false,
        errorCode: 'COOLDOWN_ACTIVE',
        cooldownRemainingSeconds: cooldownCheck.cooldownRemainingSeconds,
        message: cooldownCheck.message,
      };
    }

    set({ isLoading: true, authError: null });
    const res = await partnerAuthService.requestPartnerOtp({ phone: normalizedPhone });
    if (!res.ok) {
      set({ isLoading: false, authError: res.message });
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
      };
    }

    set({
      tempPhone: normalizedPhone,
      tempName: name || get().tempName,
      tempEmail: email || get().tempEmail,
      otpSession: startPartnerOtpSession(normalizedPhone, Date.now()),
      isLoading: false,
      authError: null,
    });
    return { ok: true };
  },

  verifyOtp: async (otp) => {
    if (get().isLoading) {
      return {
        ok: false,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: 'Verification is already in progress.',
      };
    }

    const cleanedOtp = otp.trim();
    if (!isValidOtpCode(cleanedOtp)) {
      const msg = 'Please enter all 4 numeric digits of your verification code.';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_OTP_FORMAT', message: msg };
    }

    const currentSession = get().otpSession;
    const now = Date.now();
    if (currentSession.expiresAt && now >= currentSession.expiresAt) {
      const msg = 'Your OTP has expired. Please request a new code.';
      set({ authError: msg });
      return { ok: false, errorCode: 'OTP_EXPIRED', message: msg };
    }
    if (currentSession.attempts >= currentSession.maxAttempts) {
      const msg = 'Maximum verification attempts reached. Please request a new OTP.';
      set({ authError: msg });
      return {
        ok: false,
        errorCode: 'MAX_ATTEMPTS_EXCEEDED',
        remainingAttempts: 0,
        message: msg,
      };
    }

    set({ isLoading: true, authError: null });
    const res = await partnerAuthService.verifyPartnerOtp({
      phone: get().tempPhone,
      otp: cleanedOtp,
    });

    if (!res.ok || res.data.verified === false || !res.data.partner) {
      const nextAttempts = currentSession.attempts + 1;
      const msg = res.ok ? 'Invalid verification code.' : res.message;
      const code = res.ok ? 'INVALID_OTP' : res.errorCode;
      set({
        otpSession: { ...currentSession, attempts: nextAttempts },
        isLoading: false,
        authError: msg,
      });
      return {
        ok: false,
        errorCode: code,
        message: msg,
        retryable: res.ok ? false : res.retryable,
        remainingAttempts: Math.max(0, currentSession.maxAttempts - nextAttempts),
      };
    }

    await savePartnerSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
      expiresAt: res.data.expiresAt,
      partner: res.data.partner,
    });

    set({
      partner: res.data.partner,
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? null,
      isAuthenticated: true,
      isLoading: false,
      authError: null,
      otpSession: createEmptyPartnerOtpSession(),
    });
    return { ok: true };
  },

  register: async (name, phone, email, password) => {
    if (get().isLoading) {
      return {
        ok: false,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: 'Registration is already in progress.',
      };
    }

    const trimmedName = name.trim();
    const normalizedPhone = normalizeIndianMobile(phone);
    const trimmedEmail = (email || '').trim();

    if (trimmedName.length < 2) {
      const msg = 'Please enter your full name.';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_NAME', message: msg };
    }
    if (!normalizedPhone) {
      const msg =
        'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_PHONE', message: msg };
    }
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      const msg = 'Please enter a valid email address.';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_EMAIL', message: msg };
    }

    set({ isLoading: true, authError: null });
    const res = await partnerAuthService.registerPartner({
      name: trimmedName,
      phone: normalizedPhone,
      ...(trimmedEmail ? { email: trimmedEmail } : {}),
      ...(password ? { password } : {}),
    });

    if (!res.ok) {
      set({ isLoading: false, authError: res.message });
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
      };
    }

    let partner = res.data.partner;
    const applyRes = await partnerAuthService.submitRiderApplication({
      accessToken: res.data.accessToken,
      name: trimmedName,
      phone: normalizedPhone,
      email: trimmedEmail || undefined,
    });
    if (applyRes.ok) {
      partner = { ...partner, accountStatus: applyRes.data.accountStatus };
    }

    await savePartnerSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
      expiresAt: res.data.expiresAt,
      partner,
    });

    set({
      partner,
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? null,
      isAuthenticated: true,
      isGuest: false,
      tempName: trimmedName,
      tempPhone: normalizedPhone,
      tempEmail: trimmedEmail,
      isLoading: false,
      authError: null,
    });
    return { ok: true, accountStatus: partner.accountStatus };
  },

  submitRiderApplication: async (params) => {
    if (get().isLoading) {
      return {
        ok: false,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: 'Application submission is already in progress.',
      };
    }
    set({ isLoading: true, authError: null });
    const res = await partnerAuthService.submitRiderApplication({
      accessToken: get().accessToken ?? undefined,
      ...params,
    });
    if (!res.ok) {
      set({ isLoading: false, authError: res.message });
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
      };
    }
    const existingPartner = get().partner;
    if (existingPartner && get().accessToken) {
      const updatedPartner = {
        ...existingPartner,
        accountStatus: res.data.accountStatus,
      };
      await savePartnerSession({
        accessToken: get().accessToken!,
        refreshToken: get().refreshToken ?? undefined,
        partner: updatedPartner,
      });
      set({ partner: updatedPartner });
    }
    set({ isLoading: false, authError: null });
    return { ok: true, accountStatus: res.data.accountStatus, message: res.data.message };
  },

  requestRecovery: async (identifier) => {
    const trimmed = identifier.trim();
    if (!trimmed || (!trimmed.includes('@') && !normalizeIndianMobile(trimmed))) {
      return {
        ok: false,
        errorCode: 'INVALID_PHONE',
        message: 'Enter your registered 10-digit Indian mobile number or email address.',
      };
    }
    if (trimmed.includes('@') && !isValidEmail(trimmed)) {
      return {
        ok: false,
        errorCode: 'INVALID_EMAIL',
        message: 'Please enter a valid email address.',
      };
    }

    set({ isLoading: true, authError: null });
    const res = await partnerAuthService.requestPartnerRecovery({ identifier: trimmed });
    set({ isLoading: false, authError: res.ok ? null : res.message });

    if (!res.ok) {
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
      };
    }
    return { ok: true, message: res.message };
  },

  refreshAccountStatus: async () => {
    const token = get().accessToken;
    if (!token) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Authentication required.',
      };
    }

    set({ isLoading: true });
    const res = await partnerAuthService.fetchPartnerAccountStatus({ accessToken: token });
    if (!res.ok) {
      set({ isLoading: false });
      if (res.errorCode === 'UNAUTHORIZED') {
        get().logout();
      }
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
      };
    }

    await savePartnerSession({
      accessToken: token,
      refreshToken: get().refreshToken ?? undefined,
      partner: res.data.partner,
    });
    set({ partner: res.data.partner, isLoading: false });
    return { ok: true };
  },

  refreshSessionTokens: async () => {
    const refreshToken = get().refreshToken;
    if (!refreshToken) {
      get().logout();
      return null;
    }
    const res = await partnerAuthService.refreshPartnerSession({ refreshToken });
    if (!res.ok || !res.data.accessToken || !res.data.partner) {
      get().logout();
      return null;
    }
    await savePartnerSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? refreshToken,
      expiresAt: res.data.expiresAt,
      partner: res.data.partner,
    });
    set({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? refreshToken,
      partner: res.data.partner,
      isAuthenticated: true,
    });
    return res.data.accessToken;
  },

  logout: () => {
    const token = get().accessToken;
    void stopBackgroundDeliveryTracking();
    if (token) {
      void unregisterCurrentPushToken(token);
      void partnerAuthService.logoutPartnerSession({ accessToken: token });
    }
    void clearPartnerSession();
    set({
      partner: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isGuest: false,
      authError: null,
      tempPhone: '',
      tempName: '',
      tempEmail: '',
      otpSession: createEmptyPartnerOtpSession(),
    });
  },
}));

registerApiAuthHooks({
  getAccessToken: () => usePartnerAuthStore.getState().accessToken,
  refreshAccessToken: () => usePartnerAuthStore.getState().refreshSessionTokens(),
});
