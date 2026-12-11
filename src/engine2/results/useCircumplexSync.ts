import { useEffect, type RefObject } from 'react'
import type { PlaybackSync } from './playbackSync'

// DOM bridge to the circumplex "temporal evolution" tab.
//
// WORKAROUND: @neurologyca/circumplex 1.7.0 keeps isPlaying / currentFrame
// internal (no controlled props, no callbacks). Until it exposes them, this
// hook reads and drives its own controls:
//   .anim-toggle-btn   play/pause toggle (its label is "Play" while paused)
//   .anim-time-value   current frame index (text)
//   .anim-time-slider  frame slider (onChange jumps to that frame)
// and the tab panel's inline display to know whether the tab is visible.
// Replace with the library's props when available.

const SELF_ECHO_MS = 250

export function useCircumplexSync(rootRef: RefObject<HTMLElement>, sync: PlaybackSync | undefined) {
  useEffect(() => {
    const root = rootRef.current
    if (!sync || !root) return

    let playLabel: string | null = null
    let lastPlaying = false
    let lastFrame = -1
    let ignoreUntil = 0
    let pending: number | undefined

    const q = () => {
      const btn = root.querySelector<HTMLButtonElement>('.anim-toggle-btn')
      const slider = root.querySelector<HTMLInputElement>('.anim-time-slider')
      const value = root.querySelector<HTMLElement>('.anim-time-value')
      const panel = btn?.closest<HTMLElement>('.tab-panel') ?? null
      return { btn, slider, value, panel }
    }
    const available = (panel: HTMLElement | null) => !!panel && panel.style.display !== 'none'
    const frameCount = (slider: HTMLInputElement | null) => (slider ? Number(slider.max) + 1 : 0)
    const isPlaying = (btn: HTMLButtonElement | null) => {
      if (!btn) return false
      const label = btn.textContent?.trim() ?? ''
      if (playLabel === null) playLabel = label // mounts paused (autoPlay is off)
      return label !== playLabel
    }

    // The first read only records the starting state: mounting the circumplex
    // must not move the timeline.
    let baselined = false
    const check = () => {
      const { btn, slider, value, panel } = q()
      sync.circumplexAvailable = available(panel)
      const n = frameCount(slider)
      const frame = value ? Number(value.textContent) : -1
      const playing = isPlaying(btn)
      const echo = performance.now() < ignoreUntil
      const pos = n > 1 && frame >= 0 ? frame / (n - 1) : 0
      if (!baselined) {
        if (!btn || !value) return
        baselined = true
        lastFrame = frame
        lastPlaying = playing
        return
      }
      if (frame !== lastFrame) {
        lastFrame = frame
        if (!echo && frame >= 0 && sync.circumplexAvailable) sync.emit({ type: 'seek', pos, from: 'circumplex' })
      }
      if (playing !== lastPlaying) {
        lastPlaying = playing
        if (!echo) sync.emit({ type: playing ? 'play' : 'pause', pos, from: 'circumplex' })
      }
    }

    const setFrame = (slider: HTMLInputElement, frame: number) => {
      // React-controlled input: set through the native setter, then fire the
      // event React listens to for onChange.
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(slider, String(frame))
      slider.dispatchEvent(new Event('input', { bubbles: true }))
    }

    const unsubscribe = sync.subscribe((e) => {
      if (e.from === 'circumplex') return
      const { btn, slider, panel } = q()
      if (!btn || !slider || !available(panel)) return
      ignoreUntil = performance.now() + SELF_ECHO_MS
      const n = frameCount(slider)
      const frame = Math.round(Math.max(0, Math.min(1, e.pos)) * Math.max(0, n - 1))
      if (e.type === 'pause' || e.type === 'seek') {
        if (isPlaying(btn)) btn.click()
        if (e.type === 'seek') setFrame(slider, frame)
        return
      }
      // play: jump to the timeline's position, then start once React has
      // applied the new frame (the toggle reads it from state).
      if (isPlaying(btn)) btn.click()
      setFrame(slider, frame >= n - 1 ? 0 : frame)
      window.clearTimeout(pending)
      pending = window.setTimeout(() => {
        ignoreUntil = performance.now() + SELF_ECHO_MS
        const { btn: b } = q()
        if (b && !isPlaying(b)) b.click()
      }, 60)
    })

    const observer = new MutationObserver(check)
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'max'] })
    check()

    return () => {
      observer.disconnect()
      unsubscribe()
      window.clearTimeout(pending)
      sync.circumplexAvailable = false
    }
  }, [rootRef, sync])
}
