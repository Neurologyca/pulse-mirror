import { usePulseAuthStore } from '../store/pulseAuthStore'
import { backendClient } from './backendClient'
import { getReadClient } from './resultsClient'

/** The Engine person of the signed-in user, created on the backend if needed. */
export async function ensureEngineUserId(): Promise<string> {
  const { user, setUser } = usePulseAuthStore.getState()
  if (user?.engineUserId) return user.engineUserId
  const { engineUserId } = await backendClient.ensureEngineUser()
  if (user) setUser({ ...user, engineUserId })
  return engineUserId
}

export type BaselineStatus = null | 'NOT_FOUND' | { createdAt: string; isValid: boolean }

// Engine 2.0 baseline (GET /users/{id}/baseline through the proxy), shaped for
// the settings and sidebar: null on error, 'NOT_FOUND' when there is none. The server says whether it is still valid.
// Right after a capture it answers 404 for a few seconds while it computes
// (DevLab pitfall "baseline-404-after-final"): callers poll.
export async function getBaselineStatus(): Promise<BaselineStatus> {
  const userId = usePulseAuthStore.getState().user?.engineUserId
  if (!userId) return 'NOT_FOUND'
  try {
    const info = await getReadClient().getBaselineInfo(userId)
    const status: BaselineStatus = !info || !info.lastUpdatedAt
      ? 'NOT_FOUND'
      : { createdAt: info.lastUpdatedAt, isValid: info.isValid }
    notifyBaselineStatus(status)
    return status
  } catch {
    return null
  }
}

// Every fresh answer is broadcast so the sidebar indicator (AppLayout) stays in
// sync after a baseline is captured elsewhere (Settings, CapturePage) without
// a page reload.
type BaselineListener = (status: Exclude<BaselineStatus, null>) => void
const baselineListeners = new Set<BaselineListener>()

function notifyBaselineStatus(status: Exclude<BaselineStatus, null>) {
  baselineListeners.forEach(listener => listener(status))
}

export function subscribeBaselineStatus(listener: BaselineListener): () => void {
  baselineListeners.add(listener)
  return () => { baselineListeners.delete(listener) }
}
