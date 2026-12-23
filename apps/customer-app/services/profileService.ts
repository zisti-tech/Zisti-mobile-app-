import { getCustomerApiUrl } from '../utils/apiConfig';
import { customerApiRequest } from './apiClient';

export interface CustomerProfilePatch {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  avatarUrl?: string;
}

export interface CloudUserProfileRecord {
  id: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  profilePhoto?: string | null;
  avatarUrl?: string | null;
  role?: string | null;
}

export type ProfileServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

export function mapCloudProfileToUserPatch(
  raw: CloudUserProfileRecord,
): CustomerProfilePatch {
  return {
    ...(raw.id ? { id: raw.id } : {}),
    ...(raw.name !== undefined && raw.name !== null ? { name: raw.name } : {}),
    ...(raw.email !== undefined && raw.email !== null ? { email: raw.email } : {}),
    ...(raw.phone !== undefined && raw.phone !== null ? { phone: raw.phone } : {}),
    ...(raw.profilePhoto || raw.avatarUrl
      ? { avatarUrl: raw.profilePhoto || raw.avatarUrl || undefined }
      : {}),
  };
}

export const profileService = {
  async fetchProfile(): Promise<ProfileServiceResult<CustomerProfilePatch>> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Profile service is not configured yet.',
      };
    }

    const res = await customerApiRequest<
      CloudUserProfileRecord | { user?: CloudUserProfileRecord }
    >('/users/profile', {
      method: 'GET',
      auth: true,
    });

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    const raw =
      res.data && typeof res.data === 'object' && 'user' in res.data && res.data.user
        ? res.data.user
        : (res.data as CloudUserProfileRecord);

    if (!raw || !raw.id) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Invalid profile response from server.',
      };
    }

    return { ok: true, data: mapCloudProfileToUserPatch(raw) };
  },

  async updateProfile(input: {
    name?: string;
    email?: string;
    phone?: string;
    avatarUrl?: string;
  }): Promise<ProfileServiceResult<CustomerProfilePatch>> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Profile update service is not configured yet.',
      };
    }

    const body: Record<string, unknown> = {};
    if (input.name !== undefined) body.name = input.name.trim();
    if (input.email !== undefined) body.email = input.email.trim();
    if (input.phone !== undefined) body.phone = input.phone.trim();
    if (input.avatarUrl !== undefined) body.profilePhoto = input.avatarUrl.trim();

    const res = await customerApiRequest<
      CloudUserProfileRecord | { user?: CloudUserProfileRecord }
    >('/users/profile', {
      method: 'PATCH',
      auth: true,
      body,
    });

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    const raw =
      res.data && typeof res.data === 'object' && 'user' in res.data && res.data.user
        ? res.data.user
        : (res.data as CloudUserProfileRecord);

    return {
      ok: true,
      data: raw && raw.id ? mapCloudProfileToUserPatch(raw) : input,
    };
  },
};
