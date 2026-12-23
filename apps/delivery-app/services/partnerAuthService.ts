import type {
  PartnerAccountStatus,
  PartnerAuthErrorCode,
} from '../utils/partnerAuthValidation';
import type { PartnerUser } from './partnerSessionStorage';
import { getDeliveryApiUrl } from '../utils/apiConfig';

export interface PartnerAuthSessionPayload {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  partner: PartnerUser;
}

export type PartnerAuthServiceResult<T = void> =
  | { ok: true; data: T; message?: string }
  | {
      ok: false;
      errorCode: PartnerAuthErrorCode;
      message: string;
      retryable?: boolean;
    };

export interface CloudRiderAuthUser {
  id: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  role?: string | null;
  profilePhoto?: string | null;
}

export interface CloudRiderProfile {
  id: string;
  userId?: string;
  status?: string | null;
  accountStatus?: string | null;
  isOnline?: boolean | null;
  rating?: number | null;
  vehicleType?: string | null;
  vehicleNumber?: string | null;
  user?: CloudRiderAuthUser | null;
}

export function getPartnerAuthApiBaseUrl(): string {
  return getDeliveryApiUrl(
    process.env.EXPO_PUBLIC_PARTNER_AUTH_API_URL ||
      process.env.EXPO_PUBLIC_DELIVERY_API_URL,
  );
}

export function mapCloudRiderAccountStatus(
  rawStatus?: string | null,
  defaultWhenProfilePresent: PartnerAccountStatus = 'APPROVED',
): PartnerAccountStatus {
  const normalized = (rawStatus || '').trim().toUpperCase();
  if (!normalized) return defaultWhenProfilePresent;
  if (normalized === 'APPROVED' || normalized === 'ACTIVE') return 'APPROVED';
  if (normalized === 'REJECTED') return 'REJECTED';
  if (normalized === 'SUSPENDED') return 'SUSPENDED';
  if (normalized === 'PENDING' || normalized === 'PENDING_REVIEW' || normalized === 'UNDER_REVIEW') {
    return 'UNDER_REVIEW';
  }
  if (normalized === 'DOCUMENTS_PENDING') return 'DOCUMENTS_PENDING';
  return 'REGISTERED';
}

export function adaptCloudRiderAuthResponse(
  raw: Record<string, unknown>,
  defaultStatus: PartnerAccountStatus = 'UNDER_REVIEW',
): PartnerAuthServiceResult<PartnerAuthSessionPayload> {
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
      ? (raw.user as CloudRiderAuthUser)
      : null;

  if (rawUser?.role && rawUser.role.toUpperCase() !== 'RIDER') {
    return {
      ok: false,
      errorCode: 'UNAUTHORIZED',
      message: 'This account is not registered as a Zisti Delivery Partner.',
    };
  }

  const rawPartner =
    raw.partner && typeof raw.partner === 'object'
      ? (raw.partner as PartnerUser)
      : rawUser && rawUser.id
      ? {
          id: rawUser.id,
          name: rawUser.name?.trim() || 'Delivery Partner',
          phone: rawUser.phone?.trim() || '',
          ...(rawUser.email ? { email: rawUser.email.trim() } : {}),
          accountStatus: defaultStatus,
          ...(rawUser.profilePhoto ? { avatarUrl: rawUser.profilePhoto } : {}),
        }
      : null;

  if (!rawPartner || !rawPartner.id) {
    return {
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Authentication server did not return rider profile details.',
    };
  }

  return {
    ok: true,
    data: {
      accessToken,
      refreshToken:
        typeof raw.refreshToken === 'string' ? raw.refreshToken : undefined,
      expiresAt: typeof raw.expiresAt === 'string' ? raw.expiresAt : undefined,
      partner: rawPartner,
    },
  };
}

export async function requestPartnerAuthApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PATCH';
    body?: Record<string, unknown>;
    accessToken?: string;
    timeoutMs?: number;
  },
): Promise<PartnerAuthServiceResult<T> & { status?: number }> {
  const baseUrl = getPartnerAuthApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      retryable: true,
      message:
        'Partner authentication service is not configured yet. Please try again after backend deployment.',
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

    const msg =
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
    let errorCode: PartnerAuthErrorCode = 'SERVICE_UNAVAILABLE';
    if (codeStr === 'INVALID_PHONE') errorCode = 'INVALID_PHONE';
    else if (codeStr === 'INVALID_NAME') errorCode = 'INVALID_NAME';
    else if (codeStr === 'INVALID_OTP_FORMAT') errorCode = 'INVALID_OTP_FORMAT';
    else if (response.status === 429 || codeStr === 'COOLDOWN_ACTIVE') {
      errorCode = 'COOLDOWN_ACTIVE';
    } else if (codeStr === 'OTP_EXPIRED') errorCode = 'OTP_EXPIRED';
    else if (codeStr === 'MAX_ATTEMPTS_EXCEEDED') errorCode = 'MAX_ATTEMPTS_EXCEEDED';
    else if (codeStr === 'INVALID_OTP') errorCode = 'INVALID_OTP';
    else if (response.status === 401 || response.status === 403) {
      errorCode = 'UNAUTHORIZED';
    } else if (response.status === 409) {
      errorCode = 'SERVICE_UNAVAILABLE';
    }

    return {
      ok: false,
      status: response.status,
      errorCode,
      message: msg,
      retryable: response.status >= 500,
    };
  } catch {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      retryable: true,
      message: 'Network error while contacting partner authentication service.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export const partnerAuthService = {
  async loginWithCredentials(params: {
    identifier: string;
    password: string;
  }): Promise<PartnerAuthServiceResult<PartnerAuthSessionPayload>> {
    const res = await requestPartnerAuthApi<Record<string, unknown>>(
      '/auth/login',
      { method: 'POST', body: params },
    );
    if (!res.ok) return res;
    return adaptCloudRiderAuthResponse(res.data, 'UNDER_REVIEW');
  },

  async registerPartner(params: {
    name: string;
    phone: string;
    email?: string;
    password?: string;
  }): Promise<PartnerAuthServiceResult<PartnerAuthSessionPayload>> {
    const res = await requestPartnerAuthApi<Record<string, unknown>>(
      '/auth/register',
      {
        method: 'POST',
        body: {
          name: params.name.trim(),
          phone: params.phone.trim(),
          ...(params.email?.trim() ? { email: params.email.trim() } : {}),
          ...(params.password ? { password: params.password } : {}),
          role: 'RIDER',
        },
      },
    );
    if (!res.ok) return res;
    const adapted = adaptCloudRiderAuthResponse(res.data, 'REGISTERED');
    if (!adapted.ok) return adapted;
    return {
      ...adapted,
      message: res.message,
    };
  },

  async submitRiderApplication(params: {
    accessToken?: string;
    name: string;
    phone: string;
    email?: string;
    vehicleType?: string;
    vehicleNumber?: string;
    city?: string;
    area?: string;
  }): Promise<
    PartnerAuthServiceResult<{
      accountStatus: PartnerAccountStatus;
      message?: string;
    }>
  > {
    const res = await requestPartnerAuthApi<Record<string, unknown>>(
      '/partners/apply',
      {
        method: 'POST',
        accessToken: params.accessToken,
        body: {
          type: 'RIDER',
          name: params.name.trim(),
          ownerName: params.name.trim(),
          phone: params.phone.trim(),
          ...(params.email?.trim() ? { email: params.email.trim() } : {}),
          ...(params.vehicleType?.trim()
            ? { vehicleType: params.vehicleType.trim() }
            : {}),
          ...(params.vehicleNumber?.trim()
            ? { vehicleNumber: params.vehicleNumber.trim() }
            : {}),
          ...(params.city?.trim() ? { city: params.city.trim() } : {}),
          ...(params.area?.trim() ? { area: params.area.trim() } : {}),
        },
      },
    );
    if (!res.ok) return res;

    const appObj =
      res.data.application && typeof res.data.application === 'object'
        ? (res.data.application as Record<string, unknown>)
        : res.data;

    const rawStatus =
      typeof appObj.status === 'string'
        ? appObj.status
        : 'UNDER_REVIEW';

    return {
      ok: true,
      data: {
        accountStatus: mapCloudRiderAccountStatus(rawStatus, 'UNDER_REVIEW'),
        message: res.message,
      },
    };
  },

  async fetchAuthMe(params: {
    accessToken: string;
  }): Promise<PartnerAuthServiceResult<{ user: CloudRiderAuthUser }>> {
    const res = await requestPartnerAuthApi<
      CloudRiderAuthUser | { user?: CloudRiderAuthUser }
    >('/auth/me', {
      method: 'GET',
      accessToken: params.accessToken,
    });
    if (!res.ok) return res;

    const user =
      res.data && typeof res.data === 'object' && 'user' in res.data && res.data.user
        ? res.data.user
        : (res.data as CloudRiderAuthUser);

    if (!user || !user.id) {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Rider session could not be verified.',
      };
    }

    if (user.role && user.role.toUpperCase() !== 'RIDER') {
      return {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        message: 'This account is not registered as a Zisti Delivery Partner.',
      };
    }

    return { ok: true, data: { user } };
  },

  async fetchRiderProfile(params: {
    accessToken: string;
    fallbackUser?: CloudRiderAuthUser;
  }): Promise<PartnerAuthServiceResult<{ partner: PartnerUser }>> {
    const res = await requestPartnerAuthApi<
      CloudRiderProfile | { rider?: CloudRiderProfile }
    >('/riders/me', {
      method: 'GET',
      accessToken: params.accessToken,
    });

    if (res.ok) {
      const rider =
        res.data && typeof res.data === 'object' && 'rider' in res.data && res.data.rider
          ? res.data.rider
          : (res.data as CloudRiderProfile);

      if (!rider || !rider.id) {
        return {
          ok: false,
          errorCode: 'SERVICE_UNAVAILABLE',
          message: 'Invalid rider profile response from server.',
        };
      }

      const u = rider.user || params.fallbackUser;
      const accountStatus = mapCloudRiderAccountStatus(
        rider.status ?? rider.accountStatus,
        'APPROVED',
      );

      return {
        ok: true,
        data: {
          partner: {
            id: rider.id,
            name: u?.name?.trim() || 'Delivery Partner',
            phone: u?.phone?.trim() || '',
            ...(u?.email ? { email: u.email.trim() } : {}),
            accountStatus,
            ...(typeof rider.rating === 'number' ? { rating: rider.rating } : {}),
            ...(u?.profilePhoto ? { avatarUrl: u.profilePhoto } : {}),
          },
        },
      };
    }

    if (res.errorCode === 'UNAUTHORIZED') {
      return res;
    }

    if (res.status === 404 && params.fallbackUser) {
      return {
        ok: true,
        data: {
          partner: {
            id: params.fallbackUser.id,
            name: params.fallbackUser.name?.trim() || 'Delivery Partner',
            phone: params.fallbackUser.phone?.trim() || '',
            ...(params.fallbackUser.email
              ? { email: params.fallbackUser.email.trim() }
              : {}),
            accountStatus: 'UNDER_REVIEW',
          },
        },
      };
    }

    return res;
  },

  async fetchPartnerAccountStatus(params: {
    accessToken: string;
  }): Promise<PartnerAuthServiceResult<{ partner: PartnerUser }>> {
    const meRes = await partnerAuthService.fetchAuthMe({
      accessToken: params.accessToken,
    });
    if (!meRes.ok) return meRes;

    return partnerAuthService.fetchRiderProfile({
      accessToken: params.accessToken,
      fallbackUser: meRes.data.user,
    });
  },

  // Phase 2B postponed endpoints (do not invent SMS/OTP/email/logout endpoints)
  requestPartnerOtp: (_params: { phone: string }) =>
    Promise.resolve<
      PartnerAuthServiceResult<{ message?: string; expiresInSeconds?: number }>
    >({
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message:
        'SMS OTP login is postponed until Phase 2B. Please sign in with your password.',
    }),

  verifyPartnerOtp: (_params: { phone: string; otp: string }) =>
    Promise.resolve<PartnerAuthServiceResult<PartnerAuthSessionPayload & { verified?: boolean }>>({
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message:
        'SMS OTP verification is postponed until Phase 2B. Please sign in with your password.',
    }),

  requestPartnerRecovery: (_params: { identifier: string }) =>
    Promise.resolve<PartnerAuthServiceResult<{ message?: string }>>({
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Account recovery is postponed until Phase 2B backend deployment.',
    }),

  refreshPartnerSession: (_params: { refreshToken: string }) =>
    Promise.resolve<PartnerAuthServiceResult<PartnerAuthSessionPayload>>({
      ok: false,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Session refresh is postponed until Phase 2B backend deployment.',
    }),

  logoutPartnerSession: (_params: { accessToken: string }) =>
    Promise.resolve<PartnerAuthServiceResult<{ message?: string }>>({
      ok: true,
      data: { message: 'Signed out locally.' },
    }),
};
