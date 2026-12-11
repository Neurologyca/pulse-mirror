import '@testing-library/jest-dom'
import { afterEach, beforeEach, vi } from 'vitest'

// jsdom does not implement `navigator.mediaDevices`. Components that call
// enumerateDevices() / getUserMedia() crash otherwise. Provide a minimal
// stub that returns empty results so the rest of the render can proceed;
// tests that exercise device selection should override per-case.
if (typeof navigator !== 'undefined' && !navigator.mediaDevices) {
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      enumerateDevices: () => Promise.resolve([]),
      getUserMedia: () => Promise.reject(new Error('not available in jsdom')),
      addEventListener: () => {},
      removeEventListener: () => {},
    },
  })
}

// jsdom does not implement HTMLCanvasElement.getContext. Components that
// draw to canvas (VoiceOrb, DrivingVideoPlayer frame extraction) throw
// otherwise. Provide a no-op 2D context stub.
if (typeof HTMLCanvasElement !== 'undefined' && !HTMLCanvasElement.prototype.getContext) {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext
}

// Reset all mocks after each test
afterEach(() => {
  vi.restoreAllMocks()
})

// Silence console.error in tests unless explicitly testing for it
const originalError = console.error
beforeEach(() => {
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].includes('Warning:')) return
    originalError(...args)
  }
})
afterEach(() => {
  console.error = originalError
})
