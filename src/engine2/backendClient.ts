import type { EnrolResponse, HistoryItem, ProtocolCard, PulseLanguage, PulseUser } from './backendTypes'

// The backend lives on the same origin (Vite proxies /api in dev; in production
// serve /api from the same host), so the session cookie travels on its own and
// the browser never holds a token.
const API_BASE = '/api'

export class BackendError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'BackendError'
  }
}

let onUnauthenticated: (() => void) | null = null

// Sign-in routes answer 401 for wrong credentials, not for an expired session.
const SIGN_IN_PATHS = new Set(['/auth/login'])

/** Called once by the app: a 401 from the backend means the session is gone. */
export function setUnauthenticatedHandler(handler: (() => void) | null): void {
  onUnauthenticated = handler
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (e) {
    throw new BackendError(0, 'E_NETWORK', (e as Error).message)
  }

  if (res.status === 204) return undefined as T
  // A host without the backend behind /api (an SPA fallback rewrite)
  // answers 200 with index.html: that is not a success.
  if (res.ok && !res.headers.get('content-type')?.includes('application/json')) {
    throw new BackendError(503, 'E_BACKEND_UNAVAILABLE', 'The backend is not reachable at /api')
  }
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const err = (data ?? {}) as { code?: string; message?: string }
    // The login form handles its own 401; anywhere else it means the cookie expired.
    if (res.status === 401 && !SIGN_IN_PATHS.has(path)) onUnauthenticated?.()
    throw new BackendError(res.status, err.code ?? `E_HTTP_${res.status}`, err.message ?? res.statusText)
  }
  return data as T
}

export const backendClient = {
  login: (email: string, password: string) => request<PulseUser>('POST', '/auth/login', { email, password }),
  logout: () => request<void>('POST', '/auth/logout'),
  me: () => request<PulseUser>('GET', '/auth/me'),
  listProtocols: () => request<ProtocolCard[]>('GET', '/protocols'),
  enrol: (protocolPid: string) => request<EnrolResponse>('POST', `/protocols/${encodeURIComponent(protocolPid)}/enrol`),
  history: () => request<HistoryItem[]>('GET', '/history'),
  ensureEngineUser: () => request<{ engineUserId: string }>('POST', '/me/engine-user'),
  /** The interface language, saved as the interpretation's language (narrative.language). */
  setLanguage: (language: PulseLanguage) => request<void>('POST', '/me/language', { language }),
}
