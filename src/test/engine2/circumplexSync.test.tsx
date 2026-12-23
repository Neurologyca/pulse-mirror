import { afterEach, describe, expect, it, vi } from 'vitest'
import { useEffect, useRef, useState } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { CircumplexFrameInfo, CircumplexTab } from '@neurologyca/circumplex'
import { createPlaybackSync, type PlaybackSync, type SyncEvent } from '../../engine2/results/playbackSync'
import { useCircumplexSync } from '../../engine2/results/useCircumplexSync'

// Mirrors @neurologyca/circumplex 2.0.0: only the active tab is mounted, the
// play button is an icon with aria-pressed, the time label is formatted text,
// leaving the animation tab pauses it, onTabChange skips the first render and
// onFrameChange reports the animation frame.
function FakeDashboard({
  frames,
  defaultTab,
  onTabChange,
  onFrameChange,
}: {
  frames: number
  defaultTab: CircumplexTab
  onTabChange: (tab: CircumplexTab) => void
  onFrameChange: (frame: CircumplexFrameInfo) => void
}) {
  const [tab, setTab] = useState<CircumplexTab>(defaultTab)
  const [playing, setPlaying] = useState(false)
  const [frame, setFrame] = useState(0)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    onTabChange(tab)
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (tab !== 'animation') return
    onFrameChange({ index: frame, timestamp: frame, valence: 0, activation: 0, quadrant: 'excited', source: 'animation' })
  }, [tab, frame]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (tab !== 'animation' && playing) setPlaying(false)
  }, [tab, playing])

  return (
    <div>
      {(['snapshot', 'animation'] as const).map((t) => (
        <button key={t} data-testid={`tab-${t}`} onClick={() => setTab(t)} />
      ))}
      {tab === 'animation' && (
        <div>
          <button
            className="anim-toggle-btn"
            aria-pressed={playing}
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={() => setPlaying((p) => !p)}
          >
            <svg aria-hidden="true" />
          </button>
          <input
            aria-label="frame"
            className="anim-time-slider"
            type="range"
            min={0}
            max={frames - 1}
            value={frame}
            onChange={(e) => {
              setPlaying(false)
              setFrame(Number(e.target.value))
            }}
          />
          <span className="anim-time-value">{`${frame}.0 s / 0:10`}</span>
          <button data-testid="advance" onClick={() => setFrame((f) => f + 1)} />
        </div>
      )}
    </div>
  )
}

function Host({ sync, frames = 11, defaultTab = 'animation' }: { sync: PlaybackSync; frames?: number; defaultTab?: CircumplexTab }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const handlers = useCircumplexSync(rootRef, sync)
  return (
    <div ref={rootRef}>
      <FakeDashboard frames={frames} defaultTab={defaultTab} {...handlers} />
    </div>
  )
}

const flush = () => new Promise((r) => setTimeout(r, 0))
const playBtn = () => screen.getByRole('button', { name: /play|pause/i })
const pressed = () => playBtn().getAttribute('aria-pressed')

describe('useCircumplexSync', () => {
  afterEach(() => vi.useRealTimers())

  it('reports availability only while the animation tab is active', async () => {
    const sync = createPlaybackSync()
    render(<Host sync={sync} defaultTab="snapshot" />)
    expect(sync.circumplexAvailable).toBe(false)
    fireEvent.click(screen.getByTestId('tab-animation'))
    await act(flush)
    expect(sync.circumplexAvailable).toBe(true)
    fireEvent.click(screen.getByTestId('tab-snapshot'))
    await act(flush)
    expect(sync.circumplexAvailable).toBe(false)
  })

  it('emits play, frame positions and pause from the circumplex', async () => {
    const sync = createPlaybackSync()
    const events: SyncEvent[] = []
    sync.subscribe((e) => events.push(e))
    render(<Host sync={sync} />)

    fireEvent.click(playBtn())
    await act(flush)
    fireEvent.click(screen.getByTestId('advance'))
    await act(flush)
    fireEvent.click(playBtn())
    await act(flush)

    expect(events.map((e) => e.type)).toEqual(['play', 'seek', 'pause'])
    expect(events[1]).toMatchObject({ from: 'circumplex', pos: 0.1 })
  })

  it('starts the circumplex at the timeline position when the timeline plays', async () => {
    vi.useFakeTimers()
    const sync = createPlaybackSync()
    const fromCircumplex: SyncEvent[] = []
    sync.subscribe((e) => e.from === 'circumplex' && fromCircumplex.push(e))
    render(<Host sync={sync} />)

    act(() => sync.emit({ type: 'play', pos: 0.5, from: 'timeline' }))
    await act(async () => {
      vi.advanceTimersByTime(100)
    })

    expect(pressed()).toBe('true')
    expect((screen.getByLabelText('frame') as HTMLInputElement).value).toBe('5')
    // Its own reaction is not echoed back to the timeline.
    expect(fromCircumplex).toEqual([])
  })

  it('pauses and seeks the circumplex when the timeline does', async () => {
    const sync = createPlaybackSync()
    render(<Host sync={sync} />)
    fireEvent.click(playBtn())
    await act(flush)

    act(() => sync.emit({ type: 'seek', pos: 0.3, from: 'timeline' }))
    await act(flush)

    expect(pressed()).toBe('false')
    expect((screen.getByLabelText('frame') as HTMLInputElement).value).toBe('3')
  })

  it('keeps syncing after leaving and re-entering the animation tab, without echoes', async () => {
    const sync = createPlaybackSync()
    const fromCircumplex: SyncEvent[] = []
    sync.subscribe((e) => e.from === 'circumplex' && fromCircumplex.push(e))
    render(<Host sync={sync} />)

    fireEvent.click(playBtn())
    await act(flush)
    fireEvent.click(screen.getByTestId('advance'))
    await act(flush)
    fireEvent.click(screen.getByTestId('tab-snapshot'))
    await act(flush)
    fireEvent.click(screen.getByTestId('tab-animation'))
    await act(flush)
    // Leaving the tab pauses it inside the library, so the timeline hears a
    // pause at the last frame; re-entering only records the state.
    expect(fromCircumplex.map((e) => e.type)).toEqual(['play', 'seek', 'pause'])
    expect(fromCircumplex[2]).toMatchObject({ pos: 0.1 })

    act(() => sync.emit({ type: 'seek', pos: 0.7, from: 'timeline' }))
    await act(flush)
    expect((screen.getByLabelText('frame') as HTMLInputElement).value).toBe('7')

    await new Promise((r) => setTimeout(r, 300))
    fireEvent.click(screen.getByTestId('advance'))
    await act(flush)
    expect(fromCircumplex.at(-1)).toMatchObject({ type: 'seek', pos: 0.8, from: 'circumplex' })
  })
})
