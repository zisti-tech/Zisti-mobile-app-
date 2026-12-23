import type { RestaurantPartnerProfile } from '@zisti/shared';
import type { RestaurantApprovalStatus } from './restaurantSessionStorage';
import type {
  RestaurantAuthErrorCode,
  RestaurantRegistrationData,
} from '../utils/restaurantAuthValidation';

export interface RestaurantAuthSessionPayload {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  emailVerified?: boolean;
  registrationStatus?: RestaurantApprovalStatus;
  partner: RestaurantPartnerProfile;
}

export type RestaurantAuthResult<T = void> =
  | { ok: true; data: T; message?: string }
  | {
      ok: false;
      errorCode: RestaurantAuthErrorCode;
      message: string;
      retryable?: boolean;
      cooldownRemainingSeconds?: number;
    };

export interface CloudAuthUser {
  id: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
  profilePhoto?: string | null;
}

export function getRestaurantAuthApiBaseUrl(): string {
  const raw = (
    process.env.EXPO_PUBLIC_RESTAURANT_API_URL ||
    process.env.EXPO_PUBLIC_API_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');
  if (!raw) return '';
  const isProd =
    typeof __DEV__ !== 'undefined'
      ? !__DEV__
      : process.env.NODE_ENV === 'production';
  if (
    isProd &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(raw)
  ) {
    return '';
  }
  return raw;
}

export function mapCloudApprovalStatus(
  rawStatus?: string | null,
): RestaurantApprovalStatus {
  const normalized = (rawStatus || '').trim().toUpperCase();
  if (normalized === 'APPROVED') return 'APPROVED';
  if (normalized === 'REJECTED') return 'REJECTED';
  if (normalized === 'PENDING' || normalized === 'PENDING_REVIEW') {
    return 'PENDING_REVIEW';
  }
  return 'NOT_SUBMITTED';
}

export function mapCloudUserToPartnerProfile(
  user: CloudAuthUser,
): RestaurantPartnerProfile {
  return {
    id: user.id,
    name: user.name?.trim() || 'Restaurant Partner',
    ownerName: user.name?.trim() || '',
    phone: user.phone?.trim() || '',
    email: user.email?.trim() || '',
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
    avatarUrl: user.profilePhoto || '',
  };
}

export function adaptCloudAuthResponse(
  raw: Record<string, unknown>,
  defaultStatus: RestaurantApprovalStatus = 'PENDING_REVIEW',
): RestaurantAuthResult<RestaurantAuthSessionPayload> {
  const accessToken =
    typeof raw.accessToken === 'string' && raw.accessToken
      ? raw.accessToken
      : typeof raw.token === 'string' && raw.token
      ? raw.token
      : '';

  if (!accessToken) {
    return {
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Authentication server did not return a valid session token.',
    };
  }

  const rawUser =
    raw.user && typeof raw.user === 'object'
      ? (raw.user as CloudAuthUser)
      : null;

  if (rawUser?.role && rawUser.role.toUpperCase() !== 'PARTNER') {
    return {
      ok: false,
      errorCode: 'UNAUTHORIZED',
      message:
        'This account is not registered as a Zisti Restaurant Partner.',
    };
  }

  const rawPartner =
    raw.partner && typeof raw.partner === 'object'
      ? (raw.partner as RestaurantPartnerProfile)
      : rawUser
      ? mapCloudUserToPartnerProfile(rawUser)
      : null;

  if (!rawPartner || !rawPartner.id) {
    return {
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Authentication server did not return partner profile details.',
    };
  }

  return {
    ok: true,
    data: {
      accessToken,
      refreshToken:
        typeof raw.refreshToken === 'string' ? raw.refreshToken : undefined,
      expiresAt: typeof raw.expiresAt === 'string' ? raw.expiresAt : undefined,
      emailVerified:
        typeof raw.emailVerified === 'boolean' ? raw.emailVerified : true,
      registrationStatus:
        typeof raw.registrationStatus === 'string'
          ? mapCloudApprovalStatus(raw.registrationStatus)
          : defaultStatus,
      partner: rawPartner,
    },
  };
}

export async function requestRestaurantAuthApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: Record<string, unknown>;
    accessToken?: string;
    timeoutMs?: number;
  },
): Promise<RestaurantAuthResult<T> & { status?: number }> {
  const baseUrl = getRestaurantAuthApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      retryable: true,
      message:
        'Restaurant authentication service is not configured yet. Configure EXPO_PUBLIC_RESTAURANT_API_URL to connect to the hosted backend.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 8000);

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.body) headers['Content-Type'] = 'application/json';
    if (options.accessToken) headers.Authorization = `Bearer ${options.accessToken}`;

    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (response.ok) {
      return {
        ok: true,
        status: response.status,
        data: data as T,
        message: typeof data.message === 'string' ? data.message : undefined,
      };
    }

    const nestedError =
      data.error && typeof data.error === 'object'
        ? (data.error as Record<string, unknown>)
        : null;
    const serverMsg =
      typeof nestedError?.message === 'string'
        ? nestedError.message
        : typeof data.error === 'string'
        ? data.error
        : typeof data.message === 'string'
        ? data.message
        : `Request failed (HTTP ${response.status}).`;
    const codeStr =
      typeof nestedError?.code === 'string'
        ? nestedError.code
        : typeof data.code === 'string'
        ? data.code
        : '';

    let errorCode: RestaurantAuthErrorCode = 'SERVICE_UNAVAILABLE';
    if (response.status === 409 || codeStr === 'DUPLICATE_ACCOUNT') {
      errorCode = 'DUPLICATE_ACCOUNT';
    } else if (response.status === 429 || codeStr === 'COOLDOWN_ACTIVE') {
      errorCode = 'COOLDOWN_ACTIVE';
    } else if (codeStr === 'EMAIL_UNVERIFIED') {
      errorCode = 'EMAIL_UNVERIFIED';
    } else if (codeStr === 'TOKEN_EXPIRED' || response.status === 410) {
      errorCode = 'TOKEN_EXPIRED';
    } else if (response.status === 401 || response.status === 403) {
      errorCode = 'UNAUTHORIZED';
    } else if (response.status === 400 || response.status === 404) {
      errorCode = 'VALIDATION_ERROR';
    }

    return {
      ok: false,
      status: response.status,
      errorCode,
      message: serverMsg,
      retryable: response.status >= 500,
    };
  } catch {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      retryable: true,
      message:
        'Network error while contacting the Restaurant backend. Please check your connection and retry.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export const restaurantAuthService = {
  async login(params: {
    identifier: string;
    password: string;
  }): Promise<RestaurantAuthResult<RestaurantAuthSessionPayload>> {
    const res = await requestRestaurantAuthApi<Record<string, unknown>>(
      '/auth/login',
      { method: 'POST', body: params },
    );
    if (!res.ok) return res;
    return adaptCloudAuthResponse(res.data, 'PENDING_REVIEW');
  },

  async registerOwner(params: {
    ownerName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<RestaurantAuthResult<RestaurantAuthSessionPayload>> {
    const res = await requestRestaurantAuthApi<Record<string, unknown>>(
      '/auth/register',
      {
        method: 'POST',
        body: {
          name: params.ownerName,
          email: params.email,
          phone: params.phone,
          password: params.password,
        },
      },
    );
    if (!res.ok) return res;
    const adapted = adaptCloudAuthResponse(res.data, 'NOT_SUBMITTED');
    if (!adapted.ok) return adapted;
    return {
      ...adapted,
      message: res.message,
    };
  },

  async fetchMe(params: {
    accessToken: string;
  }): Promise<RestaurantAuthResult<{ user: CloudAuthUser }>> {
    const res = await requestRestaurantAuthApi<
      CloudAuthUser | { user?: CloudAuthUser }
    >('/auth/me', {
      method: 'GET',
      accessToken: params.accessToken,
    });
    if (!res.ok) return res;
    const user =
      res.data && typeof res.data === 'object' && 'user' in res.data && res.data.user
        ? res.data.user
        : (res.data as CloudAuthUser);
    if (!user || !user.id) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Session user could not be verified.',
      };
    }
    if (user.role && user.role.toUpperCase() !== 'PARTNER') {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'This account is not a Zisti Restaurant Partner.',
      };
    }
    return { ok: true, data: { user } };
  },

  async submitRegistration(params: {
    accessToken?: string;
    data: RestaurantRegistrationData;
  }): Promise<
    RestaurantAuthResult<{
      registrationStatus: RestaurantApprovalStatus;
      partner?: RestaurantPartnerProfile;
      message?: string;
    }>
  > {
    const res = await requestRestaurantAuthApi<Record<string, unknown>>(
      '/partners/apply',
      {
        method: 'POST',
        accessToken: params.accessToken,
        body: {
          type: 'RESTAURANT',
          restaurantName: params.data.restaurantName.trim(),
          category: params.data.category.trim(),
          description: params.data.description.trim(),
          restaurantPhone: params.data.restaurantPhone.trim(),
          ownerName: params.data.ownerName.trim(),
          email: params.data.ownerEmail.trim(),
          phone: params.data.ownerPhone.trim() || params.data.restaurantPhone.trim(),
          address: params.data.address.trim(),
          area: params.data.area.trim(),
          city: params.data.city.trim(),
          state: params.data.state.trim(),
          pincode: params.data.pincode.trim(),
        },
      },
    );
    if (!res.ok) return res;

    const rawApp =
      res.data.application && typeof res.data.application === 'object'
        ? (res.data.application as Record<string, unknown>)
        : res.data;

    const rawStatus =
      typeof rawApp.status === 'string'
        ? rawApp.status
        : typeof res.data.registrationStatus === 'string'
        ? res.data.registrationStatus
        : 'PENDING_REVIEW';

    const mappedStatus = mapCloudApprovalStatus(rawStatus);
    return {
      ok: true,
      data: {
        registrationStatus:
          mappedStatus === 'NOT_SUBMITTED' ? 'PENDING_REVIEW' : mappedStatus,
        partner:
          res.data.partner && typeof res.data.partner === 'object'
            ? (res.data.partner as RestaurantPartnerProfile)
            : undefined,
        message: res.message,
      },
    };
  },

  async fetchRegistrationStatus(params: {
    accessToken: string;
  }): Promise<
    RestaurantAuthResult<{
      registrationStatus: RestaurantApprovalStatus;
      rejectionReason?: string;
      partner?: RestaurantPartnerProfile;
    }>
  > {
    const res = await requestRestaurantAuthApi<Record<string, unknown>>(
      '/restaurants/my-restaurant',
      {
        method: 'GET',
        accessToken: params.accessToken,
      },
    );
    if (res.ok) {
      const restaurant =
        res.data.restaurant && typeof res.data.restaurant === 'object'
          ? (res.data.restaurant as Record<string, unknown>)
          : res.data;
      return {
        ok: true,
        data: {
          registrationStatus: 'APPROVED',
          partner:
            restaurant && typeof restaurant.id === 'string'
              ? {
                  id: restaurant.id,
                  name: String(restaurant.name || 'Restaurant'),
                  ownerName: String(restaurant.ownerName || ''),
                  phone: String(restaurant.phone || ''),
                  email: String(restaurant.email || ''),
                  area: String(restaurant.area || restaurant.address || ''),
                  city: String(restaurant.city || ''),
                  cuisines: Array.isArray(restaurant.cuisines)
                    ? restaurant.cuisines.map(String)
                    : restaurant.cuisine || restaurant.category
                    ? [String(restaurant.cuisine || restaurant.category)]
                    : [],
                  rating: Number(restaurant.rating ?? 0),
                  ratingCount: String(restaurant.ratingCount ?? '0'),
                  isOnline: Boolean(restaurant.isOpen ?? restaurant.isOnline ?? false),
                  prepTimeMins: Number(restaurant.prepTimeMins ?? 25),
                  openingHours: String(restaurant.openingHours || '09:00 AM'),
                  closingHours: String(restaurant.closingHours || '11:00 PM'),
                  busyMode: Boolean(restaurant.busyMode ?? false),
                  autoAcceptOrders: Boolean(restaurant.autoAcceptOrders ?? false),
                  soundAlertsEnabled: Boolean(restaurant.soundAlertsEnabled ?? true),
                  avatarUrl:
                    typeof restaurant.image === 'string'
                      ? restaurant.image
                      : typeof restaurant.avatarUrl === 'string'
                      ? restaurant.avatarUrl
                      : '',
                }
              : undefined,
        },
      };
    }

    if (res.errorCode === 'UNAUTHORIZED') {
      return res;
    }

    if (res.status === 404) {
      return {
        ok: true,
        data: {
          registrationStatus: 'PENDING_REVIEW',
        },
      };
    }

    return res;
  },

  // Phase 2B postponed endpoints (retained as explicit non-working stubs until backend support is added)
  verifyEmail: (_params: { token: string }) =>
    Promise.resolve<RestaurantAuthResult<{ verified: boolean; message?: string }>>({
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Email verification is postponed until Phase 2B backend deployment.',
    }),

  resendVerificationEmail: (_params: { email: string; accessToken?: string }) =>
    Promise.resolve<RestaurantAuthResult<{ message?: string }>>({
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Email verification is postponed until Phase 2B backend deployment.',
    }),

  forgotPassword: (_params: { email: string }) =>
    Promise.resolve<RestaurantAuthResult<{ message?: string }>>({
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Password reset is postponed until Phase 2B backend deployment.',
    }),

  resetPassword: (_params: { token: string; newPassword: string }) =>
    Promise.resolve<RestaurantAuthResult<{ message?: string }>>({
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Password reset is postponed until Phase 2B backend deployment.',
    }),

  refreshSession: (_params: { refreshToken: string }) =>
    Promise.resolve<RestaurantAuthResult<RestaurantAuthSessionPayload>>({
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Session refresh is postponed until Phase 2B backend deployment.',
    }),

  logout: (_params: { accessToken: string }) =>
    Promise.resolve<RestaurantAuthResult<{ message?: string }>>({
      ok: true,
      data: { message: 'Signed out locally.' },
    }),
};
