// A localStorage-backed storage for Zustand `persist` that NEVER throws on
// write. A full localStorage (e.g. another origin key sitting at the ~5 MB
// quota) makes every `setItem` throw QuotaExceededError; with Zustand's default
// storage that error propagates uncaught and can crash the app mid-render
// (this previously broke /results). Here a quota failure is swallowed — the
// snapshot just isn't persisted this time, while the in-memory store keeps
// working normally. Shared by every persisted store (one instance is safe:
// `name` distinguishes the keys).
import { createJSONStorage } from 'zustand/middleware'

export const safeJSONStorage = createJSONStorage(() => ({
  getItem:    (name: string) => localStorage.getItem(name),
  setItem:    (name: string, value: string) => {
    try { localStorage.setItem(name, value) } catch { /* quota full — skip persisting */ }
  },
  removeItem: (name: string) => localStorage.removeItem(name),
}))
