import type { CustomerUser } from '@zisti/shared';

export interface SecureStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  deleteItem: (key: string) => Promise<void>;
}

export interface PersistedAuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  user: Pick<CustomerUser, 'id' | 'name' | 'email' | 'phone' | 'avatarUrl'>;
}

const SESSION_KEY = 'zisti_customer_auth_session_v1';

/**
 * Fallback no-op adapter used only when no secure storage adapter is registered
 * (for example, in headless Node unit tests). Never persists to insecure storage.
 */
const unconfiguredAdapter: SecureStorageAdapter = {
  getItem: async () => null,
  setItem: async () => {},
  deleteItem: async () => {},
};

let activeStorageAdapter: SecureStorageAdapter = unconfiguredAdapter;

/**
 * Registers a platform secure-storage adapter (e.g. expo-secure-store or test mock).
 */
export function registerSecureStorageAdapter(
  adapter: SecureStorageAdapter | null
): void {
  activeStorageAdapter = adapter ?? unconfiguredAdapter;
}

/**
 * Connects expo-secure-store as the native encrypted session storage backend.
 * Does not fall back to insecure storage (such as AsyncStorage or localStorage).
 */
export async function initExpoSecureStorage(): Promise<boolean> {
  try {
    const SecureStore = await import('expo-secure-store');
    if (
      typeof SecureStore.getItemAsync === 'function' &&
      typeof SecureStore.setItemAsync === 'function' &&
      typeof SecureStore.deleteItemAsync === 'function'
    ) {
      registerSecureStorageAdapter({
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

export function isAuthSessionExpired(
  session: Pick<PersistedAuthSession, 'expiresAt'>,
  nowMs: number = Date.now()
): boolean {
  if (!session.expiresAt) return false;
  const expMs = Date.parse(session.expiresAt);
  if (Number.isNaN(expMs)) return true;
  return expMs <= nowMs;
}

function sanitizeMinimalUser(
  user: CustomerUser
): PersistedAuthSession['user'] {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
  };
}

export async function saveAuthSession(session: {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  user: CustomerUser;
}): Promise<void> {
  if (!session.accessToken || !session.user?.id || session.user.isGuest) {
    return;
  }
  const minimalPayload: PersistedAuthSession = {
    accessToken: session.accessToken,
    ...(session.refreshToken ? { refreshToken: session.refreshToken } : {}),
    ...(session.expiresAt ? { expiresAt: session.expiresAt } : {}),
    user: sanitizeMinimalUser(session.user),
  };
  try {
    await activeStorageAdapter.setItem(SESSION_KEY, JSON.stringify(minimalPayload));
  } catch {
    // Handle secure storage write errors without crashing
  }
}

export async function loadAuthSession(): Promise<PersistedAuthSession | null> {
  try {
    const raw = await activeStorageAdapter.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedAuthSession & {
      user?: CustomerUser;
    };
    if (
      !parsed ||
      typeof parsed.accessToken !== 'string' ||
      !parsed.accessToken.trim() ||
      !parsed.user?.id ||
      parsed.user.isGuest
    ) {
      await clearAuthSession();
      return null;
    }
    if (isAuthSessionExpired(parsed)) {
      await clearAuthSession();
      return null;
    }
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAt: parsed.expiresAt,
      user: sanitizeMinimalUser(parsed.user),
    };
  } catch {
    await clearAuthSession();
    return null;
  }
}

export async function clearAuthSession(): Promise<void> {
  try {
    await activeStorageAdapter.deleteItem(SESSION_KEY);
  } catch {
    // Ignore storage cleanup errors on logout
  }
}
