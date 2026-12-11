import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { EnrolResponse } from '../engine2/backendTypes'

// The Engine 2.0 capture being prepared in this tab. The person picks the
// protocol (and consents) on the guided sessions page; the enrolment is only
// created when they press Start on /capture, so leaving before capturing
// leaves nothing behind in Engine. Kept in sessionStorage so a reload of
// /capture does not lose it; cleared when the capture ends.
interface CaptureState {
  // contextId: the protocol's interpretation context (e.g. "wellness"), so the
  // capture knows it before enrolling. Optional: older stored values lack it.
  protocol: { pid: string; name: string; contextId?: string | null } | null
  enrolment: EnrolResponse | null
  setProtocol: (protocol: { pid: string; name: string; contextId?: string | null } | null) => void
  setEnrolment: (enrolment: EnrolResponse | null) => void
  clear: () => void
}

export const useCaptureStore = create<CaptureState>()(
  persist(
    (set) => ({
      protocol: null,
      enrolment: null,
      setProtocol: (protocol) => set({ protocol, enrolment: null }),
      setEnrolment: (enrolment) => set({ enrolment }),
      clear: () => set({ protocol: null, enrolment: null }),
    }),
    { name: 'pulse-capture', storage: createJSONStorage(() => sessionStorage), version: 2 },
  ),
)
