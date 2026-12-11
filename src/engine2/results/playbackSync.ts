// Shared playback channel between the results timeline (HciPlayback) and the
// circumplex "temporal evolution" animation, so pressing play, pause or
// seeking in one drives the other. Positions are fractions of the session
// (0 = start, 1 = end). Each side ignores the events it emitted itself.

export type SyncSource = 'timeline' | 'circumplex'

export interface SyncEvent {
  type: 'play' | 'pause' | 'seek'
  pos: number
  from: SyncSource
}

export interface PlaybackSync {
  emit(event: SyncEvent): void
  subscribe(listener: (event: SyncEvent) => void): () => void
  /** True while the circumplex animation tab is mounted and visible. */
  circumplexAvailable: boolean
}

export function createPlaybackSync(): PlaybackSync {
  const listeners = new Set<(event: SyncEvent) => void>()
  return {
    circumplexAvailable: false,
    emit(event) {
      for (const l of listeners) l(event)
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
