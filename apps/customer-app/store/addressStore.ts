import { create } from 'zustand';
import {
  CustomerDeliveryAddress,
  validateDeliveryAddress,
} from '../utils/cartCheckoutValidation';
import { normalizeIndianMobile } from '../utils/authValidation';
import { addressService } from '../services/addressService';
import { getCustomerApiUrl } from '../utils/apiConfig';

interface AddressState {
  addresses: CustomerDeliveryAddress[];
  selectedAddressId: string | null;
  isLoading: boolean;
  error: string | null;
  selectAddress: (id: string) => void;
  fetchAddressesRemote: (fallbackPhone?: string) => Promise<void>;
  saveAddress: (
    input: Omit<CustomerDeliveryAddress, 'id'> & { id?: string }
  ) => { ok: boolean; errors?: string[]; address?: CustomerDeliveryAddress };
  saveAddressRemote: (
    input: Omit<CustomerDeliveryAddress, 'id'> & { id?: string }
  ) => Promise<{ ok: boolean; errors?: string[]; address?: CustomerDeliveryAddress }>;
  deleteAddressRemote: (id: string) => Promise<{ ok: boolean; message?: string }>;
  getSelectedAddress: () => CustomerDeliveryAddress | null;
}

const DEV_SAMPLE_ADDRESSES: CustomerDeliveryAddress[] = __DEV__
  ? [
      {
        id: 'addr-dev-1',
        label: 'Home',
        addressLine: '123, 4th Cross, HSR Layout',
        city: 'Bangalore',
        pincode: '560102',
        contactPhone: '+91 9876543210',
        coordinates: { latitude: 12.9121, longitude: 77.6446 },
      },
      {
        id: 'addr-dev-2',
        label: 'Work',
        addressLine: '27th Main Road, Sector 1, HSR Layout',
        city: 'Bangalore',
        pincode: '560102',
        contactPhone: '+91 9876543210',
        coordinates: { latitude: 12.9182, longitude: 77.6492 },
      },
    ]
  : [];

export const useAddressStore = create<AddressState>((set, get) => ({
  addresses: DEV_SAMPLE_ADDRESSES,
  selectedAddressId: __DEV__ ? DEV_SAMPLE_ADDRESSES[0].id : null,
  isLoading: false,
  error: null,

  selectAddress: (id: string) => {
    const exists = get().addresses.some((a) => a.id === id);
    if (exists) {
      set({ selectedAddressId: id });
    }
  },

  fetchAddressesRemote: async (fallbackPhone = '') => {
    if (!getCustomerApiUrl()) return;
    set({ isLoading: true, error: null });
    const res = await addressService.fetchAddresses(fallbackPhone);
    if (!res.ok) {
      set({ isLoading: false, error: res.message });
      return;
    }
    const currentSelected = get().selectedAddressId;
    const stillValid = res.data.some((a) => a.id === currentSelected);
    set({
      addresses: res.data,
      selectedAddressId: stillValid
        ? currentSelected
        : res.data[0]?.id ?? null,
      isLoading: false,
      error: null,
    });
  },

  saveAddressRemote: async (input) => {
    const normalizedPhone = normalizeIndianMobile(input.contactPhone);
    const candidate: Omit<CustomerDeliveryAddress, 'id'> = {
      label: input.label || 'Home',
      addressLine: input.addressLine.trim(),
      city: input.city.trim(),
      pincode: input.pincode.trim(),
      contactPhone: normalizedPhone || input.contactPhone.trim(),
      coordinates: input.coordinates,
    };
    const validation = validateDeliveryAddress(candidate);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    if (!getCustomerApiUrl()) {
      if (__DEV__) return get().saveAddress(input);
      return {
        ok: false,
        errors: ['Address service is not configured yet.'],
      };
    }

    const res = input.id
      ? await addressService.updateAddress(input.id, candidate)
      : await addressService.createAddress(candidate);

    if (!res.ok) {
      return { ok: false, errors: [res.message] };
    }

    set((state) => {
      const exists = state.addresses.some((a) => a.id === res.data.id);
      const next = exists
        ? state.addresses.map((a) => (a.id === res.data.id ? res.data : a))
        : [res.data, ...state.addresses];
      return { addresses: next, selectedAddressId: res.data.id, error: null };
    });
    return { ok: true, address: res.data };
  },

  deleteAddressRemote: async (id: string) => {
    if (!getCustomerApiUrl()) {
      set((state) => {
        const next = state.addresses.filter((a) => a.id !== id);
        return {
          addresses: next,
          selectedAddressId:
            state.selectedAddressId === id ? next[0]?.id ?? null : state.selectedAddressId,
        };
      });
      return { ok: true };
    }
    const res = await addressService.deleteAddress(id);
    if (!res.ok) {
      return { ok: false, message: res.message };
    }
    set((state) => {
      const next = state.addresses.filter((a) => a.id !== id);
      return {
        addresses: next,
        selectedAddressId:
          state.selectedAddressId === id ? next[0]?.id ?? null : state.selectedAddressId,
      };
    });
    return { ok: true };
  },

  saveAddress: (input) => {
    const normalizedPhone = normalizeIndianMobile(input.contactPhone);
    const candidate: Omit<CustomerDeliveryAddress, 'id'> = {
      label: input.label || 'Home',
      addressLine: input.addressLine.trim(),
      city: input.city.trim(),
      pincode: input.pincode.trim(),
      contactPhone: normalizedPhone || input.contactPhone.trim(),
      coordinates: input.coordinates,
    };

    const validation = validateDeliveryAddress(candidate);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    const id = input.id || `addr-${Date.now()}`;
    const saved: CustomerDeliveryAddress = { id, ...candidate };

    set((state) => {
      const exists = state.addresses.some((a) => a.id === id);
      const nextAddresses = exists
        ? state.addresses.map((a) => (a.id === id ? saved : a))
        : [saved, ...state.addresses];
      return {
        addresses: nextAddresses,
        selectedAddressId: saved.id,
      };
    });

    return { ok: true, address: saved };
  },

  getSelectedAddress: () => {
    const { addresses, selectedAddressId } = get();
    if (!selectedAddressId) return null;
    return addresses.find((a) => a.id === selectedAddressId) ?? null;
  },
}));
