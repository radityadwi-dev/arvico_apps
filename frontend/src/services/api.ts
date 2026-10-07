const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'https://arvicoapps.site:2201').replace(
  /\/$/,
  '',
);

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
  meta?: { total?: number };
  error?: { message?: string };
};

async function requestWithMeta<T>(path: string, init?: RequestInit) {
  if (path === '/api/products' && typeof init?.body === 'string') {
    console.log('[PRODUCT DEBUG] serialized request body:', init.body);
  }
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = (await response.json().catch(() => undefined)) as ApiEnvelope<T> | T | undefined;
  const envelope = body as ApiEnvelope<T> | undefined;
  if (!response.ok || envelope?.success === false)
    throw new ApiError(
      response.status,
      envelope?.error?.message ?? `Request failed (${response.status})`,
    );
  return {
    data: body && typeof body === 'object' && 'data' in body ? body.data : (body as T),
    meta: body && typeof body === 'object' && 'meta' in body ? body.meta : undefined,
  } as { data: T; meta?: { total?: number } };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  return (await requestWithMeta<T>(path, init)).data;
}

export const api = {
  get: <T>(path: string, init?: RequestInit) => request<T>(path, init),
  getWithMeta: <T>(path: string, init?: RequestInit) => requestWithMeta<T>(path, init),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (path: string) => request<void>(path, { method: 'DELETE' }),
};
