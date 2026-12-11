import { backendClient, setUnauthenticatedHandler } from './backendClient'
import { usePulseAuthStore } from '../store/pulseAuthStore'
import type { PulseUser } from './backendTypes'

function clearLocalSession(): void {
  usePulseAuthStore.getState().setUser(null)
}

export async function pulseSignIn(email: string, password: string): Promise<PulseUser> {
  const user = await backendClient.login(email.trim(), password)
  usePulseAuthStore.getState().setUser(user)
  return user
}

export async function pulseSignOut(): Promise<void> {
  // Clear locally even if the backend is unreachable: the cookie expires anyway.
  await backendClient.logout().catch(() => undefined)
  clearLocalSession()
}

/** Re-reads the user (and checks the cookie is still valid) on app start. */
export async function refreshPulseUser(): Promise<void> {
  if (!usePulseAuthStore.getState().user) return
  try {
    usePulseAuthStore.getState().setUser(await backendClient.me())
  } catch {
    // A 401 already cleared the session through the handler; a network error
    // keeps the cached user so the app still opens offline-first.
  }
}

/** Wires the backend's 401 to a local sign-out. Call once at start-up. */
export function installPulseAuth(): void {
  setUnauthenticatedHandler(clearLocalSession)
}
