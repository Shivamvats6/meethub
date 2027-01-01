import { SP } from './sp'

// Thin fetch wrapper for the Laravel session API (same domain, CSRF via XSRF-TOKEN cookie).

export class ApiError extends Error {
  status: number
  errors: Record<string, string[]>
  constructor(message: string, status: number, errors: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

function xsrf(): string {
  const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : ''
}

export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData
  // Server routes live under the workspace (/acme/api/...) or /super/api/...
  const full = url.startsWith('/api') ? SP.base + url : url
  const res = await fetch(full, {
    method,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'X-XSRF-TOKEN': xsrf(),
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? (isForm ? (body as FormData) : JSON.stringify(body)) : undefined,
  })

  let data: any = null
  try {
    data = await res.json()
  } catch {
    /* empty body */
  }

  if (!res.ok) {
    const errors = data?.errors ?? {}
    const first = Object.values<string[]>(errors)[0]?.[0]
    throw new ApiError(first || data?.message || `Request failed (${res.status})`, res.status, errors)
  }
  return data as T
}

export const get = <T = any>(url: string) => api<T>('GET', url)
export const post = <T = any>(url: string, body?: unknown) => api<T>('POST', url, body)
export const put = <T = any>(url: string, body?: unknown) => api<T>('PUT', url, body)
export const del = <T = any>(url: string, body?: unknown) => api<T>('DELETE', url, body)
