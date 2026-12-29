import type { CustomerUser } from '@zisti/shared';
import type { AuthErrorCode } from '../utils/authValidation';
import { getCustomerApiUrl } from '../utils/apiConfig';

export interface AuthSessionPayload {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  requiresOtp?: boolean;
  role?: string;
  user: CustomerUser;
}

export function normalizeAuthSessionPayload(
  raw: Record<string, unknown>,
): AuthSessionPayload {
  const accessToken =
    typeof raw.accessToken === 'string' && raw.accessToken.trim()
      ? raw.accessToken.trim()
      : typeof raw.token === 'string' && raw.token.trim()
      ? raw.token.trim()
      : '';
  const rawUser = (raw.user && typeof raw.user === 'object'
    ? raw.user
    : {}) as Record<string, unknown>;
  const user: CustomerUser = {
    id: typeof rawUser.id === 'string' ? rawUser.id : '',
    name: typeof rawUser.name === 'string' ? rawUser.name : '',
    email: typeof rawUser.email === 'string' ? rawUser.email : '',
    phone: typeof rawUser.phone === 'string' ? rawUser.phone : '',
    avatarUrl:
      typeof rawUser.avatarUrl === 'string'
        ? rawUser.avatarUrl
        : typeof rawUser.profilePhoto === 'string'
        ? rawUser.profilePhoto
        : undefined,
    isGuest: Boolean(rawUser.isGuest),
  };

  return {
    accessToken,
    refreshToken:
      typeof raw.refreshToken === 'string' ? raw.refreshToken : undefined,
    expiresAt: typeof raw.expiresAt === 'string' ? raw.expiresAt : undefined,
    requiresOtp: typeof raw.requiresOtp === 'boolean' ? raw.requiresOtp : undefined,
    role: typeof rawUser.role === 'string' ? rawUser.role : undefined,
    user,
  };
}

export type AuthServiceResult<T = void> =
  | { ok: true; data: T; message?: string }
  | {
      ok: false;
      errorCode: AuthErrorCode;
      message: string;
      retryable?: boolean;
      cooldownRemainingSeconds?: number;
    };

export function getAuthApiBaseUrl(): string {
  return getCustomerApiUrl(process.env.EXPO_PUBLIC_AUTH_API_URL);
}

export function isSocialAuthConfigured(provider: 'Google' | 'Apple'): boolean {
  if (provider === 'Google') {
    return Boolean(
      (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '').trim() ||
        (process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '').trim() ||
        (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '').trim() ||
        (process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '').trim(),
    );
  }
  const hasAppleWeb = Boolean(
    ((process.env.EXPO_PUBLIC_APPLE_SERVICE_ID ||
      process.env.EXPO_PUBLIC_APPLE_CLIENT_ID ||
      '').trim()) &&
      (process.env.EXPO_PUBLIC_APPLE_REDIRECT_URI || '').trim(),
  );
  return hasAppleWeb;
}

async function requestAuthApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PATCH';
    body?: Record<string, unknown>;
    accessToken?: string;
    timeoutMs?: number;
  }
): Promise<AuthServiceResult<T>> {
  const baseUrl = getAuthApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      retryable: true,
      message:
        'Authentication service is not configured yet. Please try again after the Zisti backend is deployed.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 8000);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (options.body) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.accessToken) {
      headers.Authorization = `Bearer ${options.accessToken}`;
    }

    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;

    if (response.ok) {
      const normalized =
        path === '/auth/login' ||
        path === '/auth/register' ||
        path === '/auth/google' ||
        path === '/auth/apple' ||
        path === '/auth/otp/verify' ||
        path === '/auth/session/refresh'
          ? (normalizeAuthSessionPayload(data) as unknown as T)
          : (data as T);
      return {
        ok: true,
        data: normalized,
        message: typeof data.message === 'string' ? data.message : undefined,
      };
    }

    const serverMsg =
      typeof data.error === 'string'
        ? data.error
        : typeof data.message === 'string'
        ? data.message
        : `Request failed (HTTP ${response.status}).`;

    const codeStr = typeof data.code === 'string' ? data.code : '';
    let errorCode: AuthErrorCode = 'SERVICE_UNAVAILABLE';
    let friendlyMsg = serverMsg;
    if (
      response.status === 404 &&
      (path.startsWith('/auth/otp') ||
        path.startsWith('/auth/password') ||
        path === '/users/password')
    ) {
      errorCode = 'SERVICE_UNAVAILABLE';
      friendlyMsg = path.startsWith('/auth/otp')
        ? 'Mobile OTP login is not enabled on the server yet. Please use Email & Password login.'
        : path === '/users/password'
        ? 'Password update is not enabled on the server yet.'
        : 'Password recovery via OTP is not enabled on the server yet.';
    } else if (response.status === 429 || codeStr === 'COOLDOWN_ACTIVE') {
      errorCode = 'COOLDOWN_ACTIVE';
    } else if (codeStr === 'OTP_EXPIRED') {
      errorCode = 'OTP_EXPIRED';
    } else if (codeStr === 'MAX_ATTEMPTS_EXCEEDED') {
      errorCode = 'MAX_ATTEMPTS_EXCEEDED';
    } else if (codeStr === 'INVALID_OTP') {
      errorCode = 'INVALID_OTP';
    } else if (response.status === 401 || response.status === 403) {
      errorCode = 'INVALID_PASSWORD';
    }

    return {
      ok: false,
      errorCode,
      message: friendlyMsg,
      retryable: response.status >= 500,
    };
  } catch {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      retryable: true,
      message: 'Network error while contacting authentication service. Please check your connection and retry.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export const authService = {
  registerCustomer: (params: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) =>
    requestAuthApi<AuthSessionPayload>('/auth/register', {
      method: 'POST',
      body: params,
    }),

  loginCustomer: (params: { identifier: string; password: string }) =>
    requestAuthApi<AuthSessionPayload>('/auth/login', {
      method: 'POST',
      body: params,
    }),

  loginWithGoogle: (params: { credential: string }) =>
    requestAuthApi<AuthSessionPayload>('/auth/google', {
      method: 'POST',
      body: { credential: params.credential },
    }),

  loginWithApple: (params: {
    identityToken: string;
    nonce?: string;
    fullName?: string;
  }) =>
    requestAuthApi<AuthSessionPayload>('/auth/apple', {
      method: 'POST',
      body: {
        identityToken: params.identityToken,
        ...(params.nonce ? { nonce: params.nonce } : {}),
        ...(params.fullName ? { fullName: params.fullName } : {}),
      },
    }),

  requestOtp: (params: { phone: string }) =>
    requestAuthApi<{ message?: string; expiresInSeconds?: number }>('/auth/otp/send', {
      method: 'POST',
      body: params,
    }),

  verifyOtpCode: (params: { phone: string; otp: string }) =>
    requestAuthApi<AuthSessionPayload & { verified?: boolean }>('/auth/otp/verify', {
      method: 'POST',
      body: params,
    }),

  requestPasswordRecovery: (params: { identifier: string }) =>
    requestAuthApi<{ message?: string }>('/auth/password/forgot', {
      method: 'POST',
      body: params,
    }),

  resetPassword: (params: { tokenOrOtp: string; newPassword: string; phone?: string }) =>
    requestAuthApi<{ message?: string }>('/auth/password/reset', {
      method: 'POST',
      body: params,
    }),

  refreshAuthSession: (params: { refreshToken: string }) =>
    requestAuthApi<AuthSessionPayload>('/auth/session/refresh', {
      method: 'POST',
      body: params,
    }),

  logoutSession: (params: { accessToken: string }) =>
    requestAuthApi<{ message?: string }>('/auth/logout', {
      method: 'POST',
      accessToken: params.accessToken,
    }),

  fetchAuthenticatedProfile: (params: { accessToken: string }) =>
    requestAuthApi<{ user: CustomerUser }>('/auth/me', {
      method: 'GET',
      accessToken: params.accessToken,
    }),

  updatePassword: (params: {
    accessToken: string;
    newPassword: string;
  }) =>
    requestAuthApi<{ message?: string }>('/users/password', {
      method: 'PATCH',
      accessToken: params.accessToken,
      body: {
        newPassword: params.newPassword,
      },
    }),
};
