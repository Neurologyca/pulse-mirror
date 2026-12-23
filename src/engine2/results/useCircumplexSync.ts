import { useEffect, useMemo, useRef, type RefObject } from 'react'
import type { CircumplexFrameInfo, CircumplexTab } from '@neurologyca/circumplex'
import type { PlaybackSync } from './playbackSync'

// Bridge to the circumplex "temporal evolution" (animation) tab.
//
// WORKAROUND: @neurologyca/circumplex 2.0.0 exposes callbacks (onFrameChange,
// onTabChange) but no controlled isPlaying / currentFrame props. This hook:
//   - receives the frame through onFrameChange (source 'animation') and the
//     active tab through onTabChange (pass both returned handlers to the
//     dashboard);
//   - observes the play state in the DOM: .anim-toggle-btn[aria-pressed];
//   - drives the dashboard by clicking .anim-toggle-btn and setting
//     .anim-time-slider (frame index, max = last frame).
// Only the active tab is mounted, so the animation controls exist in the DOM
// only while the "animation" tab is active. Replace the DOM part with the
// library's controlled props when available.

const SELF_ECHO_MS = 250

export interface CircumplexSyncHandlers {
  onFrameChange: (frame: CircumplexFrameInfo) => void
  onTabChange: (tab: CircumplexTab) => void
}

export function useCircumplexSync(rootRef: RefObject<HTMLElement>, sync: PlaybackSync | undefined): CircumplexSyncHandlers {
  const bridge = useRef<CircumplexSyncHandlers | null>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!sync || !root) return

    let lastPlaying = false
    let lastFrame = -1
    let ignoreUntil = 0
    let pending: number | undefined
    // Entering the animation tab (or mounting) only records the starting
    // state: it must not move the timeline.
    let playBaseline = true
    let frameBaseline = true

    const q = () => ({
      btn: root.querySelector<HTMLButtonElement>('.anim-toggle-btn'),
      slider: root.querySelector<HTMLInputElement>('.anim-time-slider'),
    })
    const frameCount = (slider: HTMLInputElement | null) => (slider ? Number(slider.max) + 1 : 0)
    const isPlaying = (btn: HTMLButtonElement | null) => btn?.getAttribute('aria-pressed') === 'true'
    // Last known frame count: the slider is gone once the tab is left.
    let lastCount = 0
    const posOf = (frame: number) => {
      const { slider } = q()
      if (slider) lastCount = frameCount(slider)
      return lastCount > 1 && frame >= 0 ? frame / (lastCount - 1) : 0
    }

    const { slider: initialSlider } = q()
    if (initialSlider) {
      lastFrame = Number(initialSlider.value)
      frameBaseline = false
    }

    const checkPlaying = () => {
      const { btn } = q()
      sync.circumplexAvailable = !!btn
      if (!btn) {
        // Leaving the tab pauses the animation inside the library: tell the
        // timeline, which otherwise keeps following a clock that has stopped.
        if (!playBaseline && lastPlaying) sync.emit({ type: 'pause', pos: posOf(lastFrame), from: 'circumplex' })
        lastPlaying = false
        playBaseline = true
        return
      }
      const playing = isPlaying(btn)
      if (playBaseline) {
        playBaseline = false
        lastPlaying = playing
        return
      }
      if (playing !== lastPlaying) {
        lastPlaying = playing
        if (performance.now() >= ignoreUntil) sync.emit({ type: playing ? 'play' : 'pause', pos: posOf(lastFrame), from: 'circumplex' })
      }
    }

    bridge.current = {
      onTabChange: (tab) => {
        sync.circumplexAvailable = tab === 'animation'
        if (tab === 'animation') {
          playBaseline = true
          frameBaseline = true
        }
      },
      onFrameChange: (frame) => {
        if (frame.source !== 'animation') return
        if (frameBaseline) {
          frameBaseline = false
          lastFrame = frame.index
          return
        }
        if (frame.index === lastFrame) return
        lastFrame = frame.index
        if (performance.now() >= ignoreUntil && sync.circumplexAvailable) {
          sync.emit({ type: 'seek', pos: posOf(frame.index), from: 'circumplex' })
        }
      },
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
      const { btn, slider } = q()
      if (!btn || !slider) return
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

    const observer = new MutationObserver(checkPlaying)
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'value', 'max'] })
    checkPlaying()

    return () => {
      observer.disconnect()
      unsubscribe()
      window.clearTimeout(pending)
      bridge.current = null
      sync.circumplexAvailable = false
    }
  }, [rootRef, sync])

  return useMemo<CircumplexSyncHandlers>(
    () => ({
      onFrameChange: (frame) => bridge.current?.onFrameChange(frame),
      onTabChange: (tab) => bridge.current?.onTabChange(tab),
    }),
    [],
  )
}
