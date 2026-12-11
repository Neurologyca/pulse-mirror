import { afterEach, describe, expect, it, vi } from 'vitest'
import { useRef, useState } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createPlaybackSync, type PlaybackSync, type SyncEvent } from '../../engine2/results/playbackSync'
import { useCircumplexSync } from '../../engine2/results/useCircumplexSync'

// Mirrors the markup of @neurologyca/circumplex 1.7.0's animation tab.
function FakeDashboard({ sync, frames = 11, tabVisible = true }: { sync: PlaybackSync; frames?: number; tabVisible?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null)
  useCircumplexSync(rootRef, sync)
  const [playing, setPlaying] = useState(false)
  const [frame, setFrame] = useState(0)
  return (
    <div ref={rootRef}>
      <div className="tab-panel" style={{ display: tabVisible ? 'block' : 'none' }}>
        <button className="anim-toggle-btn" onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          aria-label="frame"
          className="anim-time-slider"
          type="range"
          min={0}
          max={frames - 1}
          value={frame}
          onChange={(e) => setFrame(Number(e.target.value))}
        />
        <span className="anim-time-value">{frame}</span>
        <button data-testid="advance" onClick={() => setFrame((f) => f + 1)} />
      </div>
    </div>
  )
}

const flush = () => new Promise((r) => setTimeout(r, 0))

describe('useCircumplexSync', () => {
  afterEach(() => vi.useRealTimers())

  it('reports availability of the animation tab', async () => {
    const sync = createPlaybackSync()
    const { rerender } = render(<FakeDashboard sync={sync} />)
    expect(sync.circumplexAvailable).toBe(true)
    rerender(<FakeDashboard sync={sync} tabVisible={false} />)
    await act(flush)
    expect(sync.circumplexAvailable).toBe(false)
  })

  it('emits play, frame positions and pause from the circumplex', async () => {
    const sync = createPlaybackSync()
    const events: SyncEvent[] = []
    sync.subscribe((e) => events.push(e))
    render(<FakeDashboard sync={sync} />)

    fireEvent.click(screen.getByText('Play'))
    await act(flush)
    fireEvent.click(screen.getByTestId('advance'))
    await act(flush)
    fireEvent.click(screen.getByText('Pause'))
    await act(flush)

    expect(events.map((e) => e.type)).toEqual(['play', 'seek', 'pause'])
    expect(events[1]).toMatchObject({ from: 'circumplex', pos: 0.1 })
  })

  it('starts the circumplex at the timeline position when the timeline plays', async () => {
    vi.useFakeTimers()
    const sync = createPlaybackSync()
    const fromCircumplex: SyncEvent[] = []
    sync.subscribe((e) => e.from === 'circumplex' && fromCircumplex.push(e))
    render(<FakeDashboard sync={sync} />)

    act(() => sync.emit({ type: 'play', pos: 0.5, from: 'timeline' }))
    await act(async () => {
      vi.advanceTimersByTime(100)
    })

    expect(screen.getByText('Pause')).toBeTruthy()
    expect((screen.getByLabelText('frame') as HTMLInputElement).value).toBe('5')
    // Its own reaction is not echoed back to the timeline.
    expect(fromCircumplex).toEqual([])
  })

  it('pauses and seeks the circumplex when the timeline does', async () => {
    const sync = createPlaybackSync()
    render(<FakeDashboard sync={sync} />)
    fireEvent.click(screen.getByText('Play'))
    await act(flush)

    act(() => sync.emit({ type: 'seek', pos: 0.3, from: 'timeline' }))
    await act(flush)

    expect(screen.getByText('Play')).toBeTruthy()
    expect((screen.getByLabelText('frame') as HTMLInputElement).value).toBe('3')
  })
})
