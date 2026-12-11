import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { safeJSONStorage } from './safeStorage'

// Which guided-session contexts (protocol groups) the Home shows, and in what
// order. Edited from Settings → Tools → "Edit Home contexts". Keys are
// `ProtocolGroup.key`. `order` empty means "never customized": the catalogue
// keeps its default layout (featured row + "Other sessions"). A group that is
// not in `order` (published after the last save) is shown at the end.
interface HomeContextsState {
  order: string[]
  hidden: string[]
  setLayout: (order: string[], hidden: string[]) => void
}

export const useHomeContextsStore = create<HomeContextsState>()(
  persist(
    (set) => ({
      order: [],
      hidden: [],
      setLayout: (order, hidden) => set({ order, hidden }),
    }),
    { name: 'pulse-home-contexts', storage: safeJSONStorage, version: 1 },
  ),
)
