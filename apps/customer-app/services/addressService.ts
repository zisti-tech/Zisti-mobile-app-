import type { CustomerDeliveryAddress } from '../utils/cartCheckoutValidation';
import { getCustomerApiUrl } from '../utils/apiConfig';
import { customerApiRequest } from './apiClient';

export interface CloudAddressRecord {
  id: string;
  label?: string;
  line1: string;
  line2?: string | null;
  area?: string | null;
  city?: string;
  pincode?: string;
  lat?: number | null;
  lng?: number | null;
  isDefault?: boolean;
}

export function mapCloudAddressToLocal(
  raw: CloudAddressRecord,
  fallbackPhone = '',
): CustomerDeliveryAddress {
  return {
    id: raw.id,
    label: (raw.label as CustomerDeliveryAddress['label']) || 'Home',
    addressLine: [raw.line1, raw.line2, raw.area].filter(Boolean).join(', '),
    city: raw.city || '',
    pincode: raw.pincode || '',
    contactPhone: fallbackPhone,
    coordinates:
      typeof raw.lat === 'number' && typeof raw.lng === 'number'
        ? { latitude: raw.lat, longitude: raw.lng }
        : undefined,
  };
}

export type AddressServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

export const addressService = {
  async fetchAddresses(
    fallbackPhone = '',
  ): Promise<AddressServiceResult<CustomerDeliveryAddress[]>> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Address service is not configured yet.',
      };
    }
    const res = await customerApiRequest<
      CloudAddressRecord[] | { addresses?: CloudAddressRecord[] }
    >('/users/addresses', { auth: true });
    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }
    const list = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.addresses)
      ? res.data.addresses
      : [];
    return {
      ok: true,
      data: list.map((a) => mapCloudAddressToLocal(a, fallbackPhone)),
    };
  },

  async createAddress(
    input: Omit<CustomerDeliveryAddress, 'id'> & { isDefault?: boolean },
  ): Promise<AddressServiceResult<CustomerDeliveryAddress>> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Address service is not configured yet.',
      };
    }
    const res = await customerApiRequest<CloudAddressRecord>('/users/addresses', {
      method: 'POST',
      auth: true,
      body: {
        label: input.label,
        line1: input.addressLine,
        city: input.city,
        pincode: input.pincode,
        lat: input.coordinates?.latitude ?? null,
        lng: input.coordinates?.longitude ?? null,
        isDefault: input.isDefault ?? true,
      },
    });
    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }
    return {
      ok: true,
      data: mapCloudAddressToLocal(res.data, input.contactPhone),
    };
  },

  async updateAddress(
    id: string,
    input: Partial<Omit<CustomerDeliveryAddress, 'id'>>,
  ): Promise<AddressServiceResult<CustomerDeliveryAddress>> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Address service is not configured yet.',
      };
    }
    const res = await customerApiRequest<CloudAddressRecord>(
      `/users/addresses/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        auth: true,
        body: {
          ...(input.label ? { label: input.label } : {}),
          ...(input.addressLine ? { line1: input.addressLine } : {}),
          ...(input.city !== undefined ? { city: input.city } : {}),
          ...(input.pincode !== undefined ? { pincode: input.pincode } : {}),
        },
      },
    );
    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }
    return {
      ok: true,
      data: mapCloudAddressToLocal(res.data, input.contactPhone || ''),
    };
  },

  async deleteAddress(id: string): Promise<AddressServiceResult<{ deleted: boolean }>> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Address service is not configured yet.',
      };
    }
    const res = await customerApiRequest<Record<string, unknown>>(
      `/users/addresses/${encodeURIComponent(id)}`,
      { method: 'DELETE', auth: true },
    );
    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }
    return { ok: true, data: { deleted: true } };
  },
};
