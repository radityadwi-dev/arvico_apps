/**
 * Thin API client helper.
 *
 * Currently the frontend uses localStorage for all inventory data.
 * This module provides a pre-configured fetch wrapper so that future
 * features can communicate with the Arvico backend without boilerplate.
 *
 * Usage:
 *   import { api } from '@/services/api'
 *   const data = await api.get('/health')
 */

const BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3001'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${BASE_URL}${path}`
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
    ...init,
  })

  if (!response.ok) {
    throw new Error(`[api] ${init?.method ?? 'GET'} ${path} → ${response.status} ${response.statusText}`)
  }

  return response.json() as Promise<T>
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}
