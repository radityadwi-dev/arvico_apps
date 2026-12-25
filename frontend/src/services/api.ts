const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL;
const BASE_URL = (configuredBaseUrl?.startsWith('/') ? configuredBaseUrl : '/api').replace(
  /\/$/,
  '',
);
let csrfToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

function resolvePath(path: string) {
  if (BASE_URL.endsWith('/api') && path.startsWith('/api/')) return `${BASE_URL}${path.slice(4)}`;
  return `${BASE_URL}${path}`;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  meta?: { page?: number; limit?: number; total?: number; totalPages?: number };
  error?: { message?: string };
};

async function requestWithMeta<T>(
  path: string,
  init?: RequestInit,
  options?: { suppressUnauthorized?: boolean },
) {
  const method = init?.method?.toUpperCase() ?? 'GET';
  if (!csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method) && !path.endsWith('/auth/login')) {
    csrfToken = (await request<{ csrfToken: string }>('/auth/csrf')).csrfToken;
  }
  const response = await fetch(resolvePath(path), {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)
        ? { 'X-CSRF-Token': csrfToken }
        : {}),
      ...init?.headers,
    },
  });
  const body = (await response.json().catch(() => undefined)) as ApiEnvelope<T> | T | undefined;
  const envelope = body as ApiEnvelope<T> | undefined;
  if (response.status === 401 && !options?.suppressUnauthorized) unauthorizedHandler?.();
  if (!response.ok || envelope?.success === false)
    throw new ApiError(
      response.status,
      envelope?.error?.message ?? `Request failed (${response.status})`,
    );
  return {
    data: body && typeof body === 'object' && 'data' in body ? body.data : (body as T),
    meta: body && typeof body === 'object' && 'meta' in body ? body.meta : undefined,
  } as { data: T; meta?: { page?: number; limit?: number; total?: number; totalPages?: number } };
}

async function request<T>(
  path: string,
  init?: RequestInit,
  options?: { suppressUnauthorized?: boolean },
): Promise<T> {
  return (await requestWithMeta<T>(path, init, options)).data;
}

export const api = {
  get: <T>(path: string, init?: RequestInit) => request<T>(path, init),
  getWithMeta: <T>(path: string, init?: RequestInit) => requestWithMeta<T>(path, init),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (path: string) => request<void>(path, { method: 'DELETE' }),
  auth: {
    login: async (email: string, password: string) => {
      const result = await request<{ csrfToken: string }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        },
        { suppressUnauthorized: true },
      );
      csrfToken = result.csrfToken;
      return result;
    },
    me: () =>
      request<{ authenticated: true }>('/auth/me', undefined, { suppressUnauthorized: true }),
    logout: async () => {
      await request<void>('/auth/logout', { method: 'POST' });
      csrfToken = null;
    },
    clearToken: () => {
      csrfToken = null;
    },
  },
  onUnauthorized: (handler: () => void) => {
    unauthorizedHandler = handler;
  },
};
