import * as SecureStore from 'expo-secure-store';
import { RestaurantPartnerProfile } from '@zisti/shared';

const SESSION_KEY = 'zisti_restaurant_auth_session_v1';

export type RestaurantApprovalStatus =
  | 'NOT_SUBMITTED'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED';

export interface StoredRestaurantSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  emailVerified: boolean;
  registrationStatus: RestaurantApprovalStatus;
  partner: RestaurantPartnerProfile;
}

export interface SecureStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  deleteItem: (key: string) => Promise<void>;
}

const expoSecureStoreAdapter: SecureStorageAdapter = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  deleteItem: (key) => SecureStore.deleteItemAsync(key),
};

let activeAdapter: SecureStorageAdapter = expoSecureStoreAdapter;

export function registerRestaurantSecureStorageAdapter(
  adapter: SecureStorageAdapter,
): void {
  activeAdapter = adapter;
}

export function isSessionExpired(expiresAt?: string, nowMs = Date.now()): boolean {
  if (!expiresAt) return false;
  const parsed = Date.parse(expiresAt);
  if (Number.isNaN(parsed)) return true;
  return parsed <= nowMs;
}

export async function saveRestaurantSession(
  session: StoredRestaurantSession,
): Promise<void> {
  if (!session.accessToken) return;
  await activeAdapter.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function loadRestaurantSession(): Promise<StoredRestaurantSession | null> {
  try {
    const raw = await activeAdapter.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredRestaurantSession>;
    if (
      !parsed ||
      typeof parsed.accessToken !== 'string' ||
      !parsed.accessToken ||
      !parsed.partner ||
      typeof parsed.partner.id !== 'string'
    ) {
      await clearRestaurantSession();
      return null;
    }
    if (isSessionExpired(parsed.expiresAt)) {
      await clearRestaurantSession();
      return null;
    }
    return {
      accessToken: parsed.accessToken,
      refreshToken:
        typeof parsed.refreshToken === 'string'
          ? parsed.refreshToken
          : undefined,
      expiresAt:
        typeof parsed.expiresAt === 'string' ? parsed.expiresAt : undefined,
      emailVerified: Boolean(parsed.emailVerified),
      registrationStatus: parsed.registrationStatus ?? 'NOT_SUBMITTED',
      partner: parsed.partner,
    };
  } catch {
    await clearRestaurantSession();
    return null;
  }
}

export async function clearRestaurantSession(): Promise<void> {
  try {
    await activeAdapter.deleteItem(SESSION_KEY);
  } catch {
    // Ignore storage cleanup errors on logout
  }
}
