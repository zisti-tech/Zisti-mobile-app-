export interface ApiErrorShape {
  status: number;
  code: string;
  message: string;
}

export type ApiClientResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorShape };

export interface AuthRefreshHooks {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
}

let authHooks: AuthRefreshHooks | null = null;
let inflightRefresh: Promise<string | null> | null = null;

export function registerApiAuthHooks(hooks: AuthRefreshHooks): void {
  authHooks = hooks;
}

async function runSingleFlightRefresh(): Promise<string | null> {
  if (!authHooks) return null;
  if (!inflightRefresh) {
    inflightRefresh = authHooks.refreshAccessToken().finally(() => {
      inflightRefresh = null;
    });
  }
  return inflightRefresh;
}

export function extractApiError(
  status: number,
  data: Record<string, unknown>,
  fallbackMessage: string,
): ApiErrorShape {
  const nested =
    data.error && typeof data.error === 'object'
      ? (data.error as Record<string, unknown>)
      : null;
  const code =
    typeof nested?.code === 'string'
      ? nested.code
      : typeof data.code === 'string'
      ? data.code
      : status === 401
      ? 'UNAUTHORIZED'
      : status === 403
      ? 'FORBIDDEN'
      : 'REQUEST_FAILED';
  const message =
    typeof nested?.message === 'string'
      ? nested.message
      : typeof data.message === 'string'
      ? data.message
      : typeof data.error === 'string'
      ? data.error
      : fallbackMessage;

  return { status, code, message };
}

export async function apiRequest<T>(params: {
  baseUrl: string;
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH';
  accessToken?: string | null;
  body?: Record<string, unknown>;
  timeoutMs?: number;
  allowRefreshRetry?: boolean;
}): Promise<ApiClientResult<T>> {
  const cleanBase = params.baseUrl.trim().replace(/\/$/, '');
  if (!cleanBase) {
    return {
      ok: false,
      error: {
        status: 503,
        code: 'BACKEND_UNAVAILABLE',
        message: 'Backend service URL is not configured yet.',
      },
    };
  }

  const execute = async (token: string | null | undefined) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 10_000);
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (params.body) headers['Content-Type'] = 'application/json';
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch(`${cleanBase}${params.path}`, {
        method: params.method,
        headers,
        body: params.body ? JSON.stringify(params.body) : undefined,
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      return { response, data };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let token = params.accessToken ?? authHooks?.getAccessToken() ?? null;
    let { response, data } = await execute(token);

    // Only auto-refresh & retry idempotent GET requests to avoid duplicating mutations
    const canRetry =
      response.status === 401 &&
      params.method === 'GET' &&
      params.allowRefreshRetry !== false &&
      authHooks !== null;

    if (canRetry) {
      const nextToken = await runSingleFlightRefresh();
      if (nextToken) {
        token = nextToken;
        ({ response, data } = await execute(token));
      }
    }

    if (!response.ok) {
      return {
        ok: false,
        error: extractApiError(
          response.status,
          data,
          `Request failed (HTTP ${response.status}).`,
        ),
      };
    }

    return { ok: true, data: data as T };
  } catch {
    return {
      ok: false,
      error: {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Network error while contacting Zisti Delivery service.',
      },
    };
  }
}
