import { getCustomerApiUrl } from '../utils/apiConfig';
import { loadAuthSession } from './sessionStorage';

export type ApiClientErrorCode =
  | 'SERVICE_UNAVAILABLE'
  | 'NETWORK_ERROR'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'HTTP_ERROR';

export type ApiClientResult<T> =
  | { ok: true; status: number; data: T; message?: string }
  | {
      ok: false;
      status: number;
      code: ApiClientErrorCode;
      message: string;
      retryable: boolean;
    };

export async function customerApiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: Record<string, unknown>;
    auth?: boolean;
    accessToken?: string;
    overrideBaseUrl?: string;
    timeoutMs?: number;
  } = {},
): Promise<ApiClientResult<T>> {
  const baseUrl = getCustomerApiUrl(options.overrideBaseUrl);
  if (!baseUrl) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message:
        'API service is not configured yet. Configure EXPO_PUBLIC_API_URL to connect.',
      retryable: true,
    };
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 8000);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (options.body) {
      headers['Content-Type'] = 'application/json';
    }

    let token = options.accessToken;
    if (!token && options.auth) {
      const session = await loadAuthSession();
      token = session?.accessToken;
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${baseUrl}${normalizedPath}`, {
      method: options.method ?? 'GET',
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

    const message =
      typeof data.error === 'string'
        ? data.error
        : typeof data.message === 'string'
        ? data.message
        : `Request failed (HTTP ${response.status}).`;

    let code: ApiClientErrorCode = 'HTTP_ERROR';
    if (response.status === 401 || response.status === 403) code = 'UNAUTHORIZED';
    else if (response.status === 404) code = 'NOT_FOUND';
    else if (response.status === 400) code = 'VALIDATION_ERROR';
    else if (response.status >= 500) code = 'SERVICE_UNAVAILABLE';

    return {
      ok: false,
      status: response.status,
      code,
      message,
      retryable: response.status >= 500,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Network error while contacting server. Please check your connection and retry.',
      retryable: true,
    };
  } finally {
    clearTimeout(timer);
  }
}
