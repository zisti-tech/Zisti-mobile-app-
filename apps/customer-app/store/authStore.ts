import { create } from 'zustand';
import {
  AuthActionResult,
  MIN_PASSWORD_LENGTH,
  OtpSessionState,
  canRequestOtp,
  createEmptyOtpSession,
  isValidEmail,
  isValidOtpCode,
  normalizeIndianMobile,
  startOtpSession,
} from '../utils/authValidation';
import { authService } from '../services/authService';
import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
} from '../services/sessionStorage';

export interface CustomerUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  gender?: string;
  dob?: string;
  isGuest?: boolean;
}

interface AuthState {
  user: CustomerUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isSessionRestored: boolean;
  isLoading: boolean;
  authError: string | null;
  tempPhone: string;
  tempName: string;
  tempEmail: string;
  otpSession: OtpSessionState;

  // Actions
  clearAuthError: () => void;
  setTempAuthData: (data: { phone?: string; name?: string; email?: string }) => void;
  restoreSession: () => Promise<void>;
  refreshSession: () => Promise<AuthActionResult>;
  fetchProfile: () => Promise<AuthActionResult>;
  loginWithCredentials: (identifier: string, password: string) => Promise<AuthActionResult>;
  loginWithGoogle: (credential: string) => Promise<AuthActionResult>;
  loginWithApple: (params: {
    identityToken: string;
    nonce?: string;
    fullName?: string;
  }) => Promise<AuthActionResult>;
  sendOtp: (phone: string, name?: string, email?: string) => Promise<AuthActionResult>;
  verifyOtp: (otp: string) => Promise<AuthActionResult>;
  signup: (
    name: string,
    email: string,
    phone: string,
    password: string
  ) => Promise<AuthActionResult>;
  requestPasswordRecovery: (identifier: string) => Promise<AuthActionResult>;
  resetPassword: (
    tokenOrOtp: string,
    newPassword: string,
    phone?: string
  ) => Promise<AuthActionResult>;
  changePassword: (newPassword: string) => Promise<AuthActionResult>;
  loginAsGuest: () => void;
  logout: () => void;
  updateProfile: (updates: Partial<CustomerUser>) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isSessionRestored: false,
  isLoading: false,
  authError: null,
  tempPhone: '',
  tempName: '',
  tempEmail: '',
  otpSession: createEmptyOtpSession(),

  clearAuthError: () => set({ authError: null }),

  setTempAuthData: (data) => {
    set((state) => ({
      tempPhone: data.phone ?? state.tempPhone,
      tempName: data.name ?? state.tempName,
      tempEmail: data.email ?? state.tempEmail,
    }));
  },

  restoreSession: async () => {
    try {
      const stored = await loadAuthSession();
      if (!stored) {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isSessionRestored: true,
        });
        return;
      }
      set({
        user: { ...stored.user, isGuest: false },
        accessToken: stored.accessToken,
        refreshToken: stored.refreshToken ?? null,
        isAuthenticated: true,
        isSessionRestored: true,
        authError: null,
      });
    } catch {
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isSessionRestored: true,
      });
    }
  },

  refreshSession: async () => {
    const currentRefresh = get().refreshToken;
    if (!currentRefresh) {
      await clearAuthSession();
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
      });
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Your session has expired. Please sign in again.',
      };
    }

    const res = await authService.refreshAuthSession({ refreshToken: currentRefresh });
    if (!res.ok) {
      await clearAuthSession();
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        authError: res.message,
      });
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
      };
    }

    const nextUser: CustomerUser = { ...res.data.user, isGuest: false };
    await saveAuthSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? currentRefresh,
      expiresAt: res.data.expiresAt,
      user: nextUser,
    });
    set({
      user: nextUser,
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? currentRefresh,
      isAuthenticated: true,
      authError: null,
    });
    return { ok: true };
  },

  fetchProfile: async () => {
    const token = get().accessToken;
    if (!token || !get().isAuthenticated || get().user?.isGuest) {
      return {
        ok: false,
        errorCode: 'SERVICE_UNAVAILABLE',
        message: 'Authentication required.',
      };
    }

    const res = await authService.fetchAuthenticatedProfile({ accessToken: token });
    if (!res.ok) {
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
      };
    }

    const nextUser: CustomerUser = { ...res.data.user, isGuest: false };
    set({ user: nextUser });
    return { ok: true };
  },

  loginWithCredentials: async (identifier, password) => {
    if (get().isLoading) {
      return {
        ok: false,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: 'Sign-in is already in progress.',
      };
    }

    const trimmedIdentifier = identifier.trim();
    if (
      !trimmedIdentifier ||
      (!trimmedIdentifier.includes('@') && !normalizeIndianMobile(trimmedIdentifier))
    ) {
      const msg = 'Please enter a valid email address or 10-digit Indian mobile number.';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_EMAIL', message: msg };
    }
    if (trimmedIdentifier.includes('@') && !isValidEmail(trimmedIdentifier)) {
      const msg = 'Please enter a valid email address.';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_EMAIL', message: msg };
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      const msg = `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_PASSWORD', message: msg };
    }

    set({ isLoading: true, authError: null });

    const res = await authService.loginCustomer({
      identifier: trimmedIdentifier,
      password,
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

    const loggedUser: CustomerUser = {
      ...res.data.user,
      isGuest: false,
    };

    await saveAuthSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
      expiresAt: res.data.expiresAt,
      user: loggedUser,
    });

    set({
      user: loggedUser,
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? null,
      isAuthenticated: true,
      isLoading: false,
      authError: null,
    });
    return { ok: true };
  },

  loginWithGoogle: async (credential) => {
    if (get().isLoading) {
      return {
        ok: false,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: 'Sign-in is already in progress.',
      };
    }

    const trimmed = credential.trim();
    if (!trimmed) {
      const msg = 'Google authentication token is missing.';
      set({ authError: msg });
      return { ok: false, errorCode: 'UNAUTHORIZED', message: msg };
    }

    set({ isLoading: true, authError: null });
    const res = await authService.loginWithGoogle({ credential: trimmed });
    if (!res.ok) {
      set({ isLoading: false, authError: res.message });
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
      };
    }

    const rawRole = res.data.role || (res.data.user as CustomerUser & { role?: string }).role;
    if (rawRole && rawRole.toUpperCase() !== 'CUSTOMER') {
      const msg = 'Google Sign-In is only available for Customer accounts.';
      set({ isLoading: false, authError: msg });
      return { ok: false, errorCode: 'UNAUTHORIZED', message: msg };
    }

    const loggedUser: CustomerUser = {
      ...res.data.user,
      isGuest: false,
    };

    await saveAuthSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
      expiresAt: res.data.expiresAt,
      user: loggedUser,
    });

    set({
      user: loggedUser,
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? null,
      isAuthenticated: true,
      isLoading: false,
      authError: null,
    });
    return { ok: true };
  },

  loginWithApple: async (params) => {
    if (get().isLoading) {
      return {
        ok: false,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: 'Sign-in is already in progress.',
      };
    }

    const identityToken = params.identityToken.trim();
    if (!identityToken) {
      const msg = 'Apple identity token is missing.';
      set({ authError: msg });
      return { ok: false, errorCode: 'UNAUTHORIZED', message: msg };
    }

    set({ isLoading: true, authError: null });
    const res = await authService.loginWithApple({
      identityToken,
      nonce: params.nonce,
      fullName: params.fullName,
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

    const rawRole = res.data.role || (res.data.user as CustomerUser & { role?: string }).role;
    if (rawRole && rawRole.toUpperCase() !== 'CUSTOMER') {
      const msg = 'Apple Sign-In is only available for Customer accounts.';
      set({ isLoading: false, authError: msg });
      return { ok: false, errorCode: 'UNAUTHORIZED', message: msg };
    }

    const loggedUser: CustomerUser = {
      ...res.data.user,
      isGuest: false,
    };

    await saveAuthSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
      expiresAt: res.data.expiresAt,
      user: loggedUser,
    });

    set({
      user: loggedUser,
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? null,
      isAuthenticated: true,
      isLoading: false,
      authError: null,
    });
    return { ok: true };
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
        'Please enter a valid 10-digit Indian mobile number (starting with 6, 7, 8, or 9).';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_PHONE', message: msg };
    }

    const now = Date.now();
    const cooldownCheck = canRequestOtp(get().otpSession, normalizedPhone, now);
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

    const res = await authService.requestOtp({ phone: normalizedPhone });
    if (!res.ok) {
      set({ isLoading: false, authError: res.message });
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
        cooldownRemainingSeconds: res.cooldownRemainingSeconds,
      };
    }

    const nextSession = startOtpSession(normalizedPhone, Date.now());
    set({
      tempPhone: normalizedPhone,
      tempName: name || get().tempName,
      tempEmail: email || get().tempEmail,
      otpSession: nextSession,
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
      const msg = 'This OTP has expired. Please request a new verification code.';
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

    const { tempPhone } = get();
    const res = await authService.verifyOtpCode({
      phone: tempPhone,
      otp: cleanedOtp,
    });

    if (!res.ok || res.data.verified === false || !res.data.user) {
      const nextAttempts = currentSession.attempts + 1;
      const errMsg = res.ok
        ? 'The verification code entered is incorrect.'
        : res.message;
      const errCode = res.ok ? 'INVALID_OTP' : res.errorCode;
      set({
        otpSession: { ...currentSession, attempts: nextAttempts },
        isLoading: false,
        authError: errMsg,
      });
      return {
        ok: false,
        errorCode: errCode,
        message: errMsg,
        retryable: res.ok ? false : res.retryable,
        remainingAttempts: Math.max(0, currentSession.maxAttempts - nextAttempts),
      };
    }

    const verifiedUser: CustomerUser = {
      ...res.data.user,
      isGuest: false,
    };

    await saveAuthSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
      expiresAt: res.data.expiresAt,
      user: verifiedUser,
    });

    set({
      user: verifiedUser,
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken ?? null,
      isAuthenticated: true,
      isLoading: false,
      authError: null,
      otpSession: createEmptyOtpSession(),
    });
    return { ok: true };
  },

  signup: async (name, email, phone, password) => {
    if (get().isLoading) {
      return {
        ok: false,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: 'Sign-up is already in progress.',
      };
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const normalizedPhone = normalizeIndianMobile(phone);

    if (trimmedName.length < 2) {
      const msg = 'Please enter your full name.';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_PASSWORD', message: msg };
    }
    if (!normalizedPhone) {
      const msg =
        'Please enter a valid 10-digit Indian mobile number (starting with 6, 7, 8, or 9).';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_PHONE', message: msg };
    }
    if (!isValidEmail(trimmedEmail)) {
      const msg = 'Please enter a valid email address.';
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_EMAIL', message: msg };
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      const msg = `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
      set({ authError: msg });
      return { ok: false, errorCode: 'INVALID_PASSWORD', message: msg };
    }

    set({ isLoading: true, authError: null });

    const res = await authService.registerCustomer({
      name: trimmedName,
      email: trimmedEmail,
      phone: normalizedPhone,
      password,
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

    const registeredUser: CustomerUser | null =
      res.data?.accessToken && res.data?.user?.id
        ? { ...res.data.user, isGuest: false }
        : null;

    if (registeredUser && !res.data.requiresOtp) {
      await saveAuthSession({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
        expiresAt: res.data.expiresAt,
        user: registeredUser,
      });
      set({
        user: registeredUser,
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken ?? null,
        isAuthenticated: true,
        tempName: trimmedName,
        tempEmail: trimmedEmail,
        tempPhone: normalizedPhone,
        isLoading: false,
        authError: null,
      });
      return { ok: true, requiresOtp: false };
    }

    set({
      tempName: trimmedName,
      tempEmail: trimmedEmail,
      tempPhone: normalizedPhone,
      isLoading: false,
      authError: null,
    });
    return { ok: true, requiresOtp: Boolean(res.data?.requiresOtp) };
  },

  requestPasswordRecovery: async (identifier) => {
    const trimmed = identifier.trim();
    if (!trimmed || (!trimmed.includes('@') && !normalizeIndianMobile(trimmed))) {
      return {
        ok: false,
        errorCode: 'INVALID_EMAIL',
        message: 'Please enter a valid email address or 10-digit Indian mobile number.',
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
    const res = await authService.requestPasswordRecovery({ identifier: trimmed });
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

  resetPassword: async (tokenOrOtp, newPassword, phone) => {
    if (!tokenOrOtp.trim() || newPassword.length < MIN_PASSWORD_LENGTH) {
      return {
        ok: false,
        errorCode: 'INVALID_PASSWORD',
        message: `Please enter a valid OTP and a password of at least ${MIN_PASSWORD_LENGTH} characters.`,
      };
    }

    set({ isLoading: true, authError: null });
    const res = await authService.resetPassword({
      tokenOrOtp: tokenOrOtp.trim(),
      newPassword,
      ...(phone ? { phone } : {}),
    });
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

  changePassword: async (newPassword) => {
    const token = get().accessToken;
    const user = get().user;
    if (!token || !get().isAuthenticated || !user || user.isGuest) {
      return {
        ok: false,
        errorCode: 'INVALID_PASSWORD',
        message: 'Please sign in with your Zisti account to update your password.',
      };
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return {
        ok: false,
        errorCode: 'INVALID_PASSWORD',
        message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      };
    }

    set({ isLoading: true, authError: null });
    const res = await authService.updatePassword({
      accessToken: token,
      newPassword,
    });
    set({ isLoading: false, authError: res.ok ? null : res.message });

    if (!res.ok) {
      return {
        ok: false,
        errorCode: res.errorCode,
        message: res.message,
        retryable: res.retryable,
      };
    }
    return { ok: true, message: res.message || 'Password updated successfully.' };
  },

  loginAsGuest: () => {
    void clearAuthSession();
    set({
      user: {
        id: 'guest',
        name: 'Guest User',
        email: '',
        phone: '',
        isGuest: true,
      },
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      authError: null,
      otpSession: createEmptyOtpSession(),
    });
  },

  logout: () => {
    const token = get().accessToken;
    if (token) {
      void authService.logoutSession({ accessToken: token });
    }
    void clearAuthSession();
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      authError: null,
      tempPhone: '',
      tempName: '',
      tempEmail: '',
      otpSession: createEmptyOtpSession(),
    });
  },

  updateProfile: (updates) => {
    const { user, isAuthenticated } = get();
    if (!user || !isAuthenticated || user.isGuest) {
      return false;
    }
    set({ user: { ...user, ...updates } });
    return true;
  },
}));
