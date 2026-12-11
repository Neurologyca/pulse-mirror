import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { safeJSONStorage } from './safeStorage'

// The camera the person picked on the capture check screen ('' = the system
// default). The Settings baseline uses the same one: the baseline and the
// measurement must come from the same source (DevLab, "Golden rules").
// Also the language the person last declared they speak in (transcription):
// declared by them, never taken from the interface or the account language
// (Engine 2 guide, step 5). null until they pick one.
// Per browser (device ids are), in localStorage.
interface CaptureDevicesState {
  cameraId: string
  setCameraId: (id: string) => void
  spokenLanguage: 'en' | 'es' | null
  setSpokenLanguage: (language: 'en' | 'es') => void
}

export const useCaptureDevicesStore = create<CaptureDevicesState>()(
  persist(
    (set) => ({
      cameraId: '',
      setCameraId: (cameraId) => set({ cameraId }),
      spokenLanguage: null,
      setSpokenLanguage: (spokenLanguage) => set({ spokenLanguage }),
    }),
    { name: 'pulse-capture-devices', storage: safeJSONStorage },
  ),
)
