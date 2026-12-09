const configuredApiUrl = import.meta.env.VITE_API_URL
const API_BASE_URL = configuredApiUrl?.replace(/\/$/, '')
export const TOKEN_STORAGE_KEY = 'websy_resume_token'
export const AUTH_EXPIRED_EVENT = 'websy:auth-expired'
export const cookieSessions = import.meta.env.VITE_COOKIE_SESSION === 'true'

let memoryToken: string | null = null

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return memoryToken
  try {
    memoryToken = window.localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    // Keep the in-memory token when browser storage is unavailable.
  }
  return memoryToken
}

export function storeToken(token: string): void {
  memoryToken = token
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } catch {
    // The in-memory token still supports requests for this page session.
  }
}

export function clearStoredToken(): void {
  memoryToken = null
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // Clearing the in-memory token is sufficient when storage is unavailable.
  }
}

export function expireSession() {
  clearStoredToken()
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
}

function apiErrorMessage(payload: unknown, fallback: string): string {
  if (typeof payload !== 'object' || payload === null || !('error' in payload)) return fallback
  const apiError = payload.error
  if (typeof apiError !== 'object' || apiError === null || !('message' in apiError)) return fallback
  return typeof apiError.message === 'string' ? apiError.message : fallback
}

async function authorizedRequest(path: string, options: RequestInit, accept: string) {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_URL is required. Configure the API URL before using the application.')
  }
  const headers = new Headers(options.headers)
  headers.set('Accept', accept)
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')

  const token = getStoredToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (cookieSessions) headers.set('X-Websy-Client', 'cookie')

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers, ...(cookieSessions ? { credentials: 'include' as const } : {}) })
  if (response.status === 401 && path !== '/api/auth/login' && path !== '/api/auth/signup') expireSession()

  return response
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await authorizedRequest(path, options, 'application/json')
  const payload: unknown = response.status === 204 ? undefined : await response.json().catch(() => undefined)
  if (!response.ok) {
    throw new Error(apiErrorMessage(payload, response.statusText || 'The request failed.'))
  }

  return payload as T
}

export async function requestDocumentPdf(resource: 'resumes' | 'cover-letters', id: string, paperSize: 'A4' | 'Letter', filename: string, signal: AbortSignal) {
  const response = await authorizedRequest(`/api/${resource}/${encodeURIComponent(id)}/pdf`, {
    method: 'POST',
    body: JSON.stringify({ paperSize, filename }),
    signal,
  }, 'application/pdf')
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => undefined)
    throw new Error(apiErrorMessage(payload, 'Could not generate your PDF. Please try again.'))
  }
  if (response.headers.get('content-type')?.split(';')[0] !== 'application/pdf') {
    throw new Error('The server did not return a PDF. Please try again.')
  }
  return response.blob()
}

export async function requestPublicResume(slug: string, signal: AbortSignal) {
  if (!API_BASE_URL) throw new Error('The resume service is unavailable.')
  const response = await fetch(`${API_BASE_URL}/api/public/resumes/${encodeURIComponent(slug)}`, {
    signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
    headers: { Accept: 'application/json' },
  })
  if (response.status === 404) throw new Error('This resume link is unavailable.')
  if (!response.ok) throw new Error('Unable to load this resume. Try again in a moment.')
  return await response.json() as { template: string; data: unknown }
}
