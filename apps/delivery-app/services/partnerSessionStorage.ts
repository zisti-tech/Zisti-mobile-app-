import type { PartnerAccountStatus } from '../utils/partnerAuthValidation';

export interface PartnerUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  accountStatus: PartnerAccountStatus;
  rating?: number;
  avatarUrl?: string;
}

export interface PersistedPartnerSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  partner: Pick<PartnerUser, 'id' | 'name' | 'phone' | 'email' | 'accountStatus'>;
}

export interface SecureStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  deleteItem: (key: string) => Promise<void>;
}

const PARTNER_SESSION_KEY = 'zisti_partner_auth_session_v1';

const unconfiguredAdapter: SecureStorageAdapter = {
  getItem: async () => null,
  setItem: async () => {},
  deleteItem: async () => {},
};

let activeAdapter: SecureStorageAdapter = unconfiguredAdapter;

export function registerPartnerSecureStorageAdapter(
  adapter: SecureStorageAdapter | null
): void {
  activeAdapter = adapter ?? unconfiguredAdapter;
}

export async function initPartnerSecureStorage(): Promise<boolean> {
  try {
    const SecureStore = await import('expo-secure-store');
    if (
      typeof SecureStore.getItemAsync === 'function' &&
      typeof SecureStore.setItemAsync === 'function' &&
      typeof SecureStore.deleteItemAsync === 'function'
    ) {
      registerPartnerSecureStorageAdapter({
        getItem: (key) => SecureStore.getItemAsync(key),
        setItem: (key, value) => SecureStore.setItemAsync(key, value),
        deleteItem: (key) => SecureStore.deleteItemAsync(key),
      });
      return true;
    }
  } catch {
    // Unavailable outside native Expo runtime
  }
  return false;
}

export function isPartnerSessionExpired(
  session: Pick<PersistedPartnerSession, 'expiresAt'>,
  nowMs: number = Date.now()
): boolean {
  if (!session.expiresAt) return false;
  const expMs = Date.parse(session.expiresAt);
  if (Number.isNaN(expMs)) return true;
  return expMs <= nowMs;
}

function sanitizePartnerMetadata(
  partner: PartnerUser
): PersistedPartnerSession['partner'] {
  return {
    id: partner.id,
    name: partner.name,
    phone: partner.phone,
    ...(partner.email ? { email: partner.email } : {}),
    accountStatus: partner.accountStatus,
  };
}

export async function savePartnerSession(session: {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  partner: PartnerUser;
}): Promise<void> {
  if (!session.accessToken || !session.partner?.id) {
    return;
  }
  const payload: PersistedPartnerSession = {
    accessToken: session.accessToken,
    ...(session.refreshToken ? { refreshToken: session.refreshToken } : {}),
    ...(session.expiresAt ? { expiresAt: session.expiresAt } : {}),
    partner: sanitizePartnerMetadata(session.partner),
  };
  try {
    await activeAdapter.setItem(PARTNER_SESSION_KEY, JSON.stringify(payload));
  } catch {
    // Handle SecureStore write errors without crashing
  }
}

export async function loadPartnerSession(): Promise<PersistedPartnerSession | null> {
  try {
    const raw = await activeAdapter.getItem(PARTNER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedPartnerSession;
    if (
      !parsed ||
      typeof parsed.accessToken !== 'string' ||
      !parsed.accessToken.trim() ||
      !parsed.partner?.id ||
      !parsed.partner?.accountStatus
    ) {
      await clearPartnerSession();
      return null;
    }
    if (isPartnerSessionExpired(parsed)) {
      await clearPartnerSession();
      return null;
    }
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAt: parsed.expiresAt,
      partner: sanitizePartnerMetadata(parsed.partner),
    };
  } catch {
    await clearPartnerSession();
    return null;
  }
}

export async function clearPartnerSession(): Promise<void> {
  try {
    await activeAdapter.deleteItem(PARTNER_SESSION_KEY);
  } catch {
    // Ignore storage cleanup errors on logout
  }
}
