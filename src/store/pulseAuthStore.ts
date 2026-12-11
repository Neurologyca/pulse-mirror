import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { safeJSONStorage } from './safeStorage'
import type { PulseUser } from '../engine2/backendTypes'

// The signed-in Pulse user (Engine 2.0 login against the Pulse backend). The
// session itself is an httpOnly cookie: nothing secret is kept here, only what
// the UI shows and routes on. A 401 from the backend clears it.
interface PulseAuthState {
  user: PulseUser | null
  setUser: (user: PulseUser | null) => void
}

export const usePulseAuthStore = create<PulseAuthState>()(
  persist(
    (set) => ({
      user: null,
      setUser: (user) => set({ user }),
    }),
    { name: 'pulse-auth', storage: safeJSONStorage, version: 1 },
  ),
)
