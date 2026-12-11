// Shared TTS utilities — extracted from TagAnswerStep for reuse in wellness probes.

export interface TtsOptions {
  voice?:        string
  instructions?: string
}

const TTS_INSTRUCTIONS = 'Speak with a warm, empathetic tone like a therapist gently asking a reflective question. Use clear rising intonation at the end of each question. Speak slowly and calmly.'

// Castilian Spanish (Spain) accent — used for breathing and grounding probes.
export const CASTILIAN_TTS_OPTS: TtsOptions = {
  instructions: 'Habla en español de España con acento castellano. Voz cálida, tranquila y terapéutica. Ritmo lento y pausado, ideal para una sesión de relajación y mindfulness.',
}

// Castilian Spanish — conversational/survey register (image & verbal probes).
// Natural intonation, genuine curiosity, no meditation slowness.
export const CASTILIAN_SURVEY_TTS_OPTS: TtsOptions = {
  voice:        'shimmer',
  instructions: 'Speak in natural, warm Castilian Spanish from Spain. Expressive intonation that follows sentence structure: smooth, slightly lower tone for introductory setup clauses; genuine rising intonation on questions (¿...?); brief natural pauses at commas; a noticeably shorter pause and slightly flatter tone for parenthetical content inside dashes (—like this—) as if listing examples in passing. Vary pace naturally: unhurried on key concepts, slightly faster on connective phrases. Warm, curious, genuinely engaged — like a real person asking these questions face to face, not reading from a script.',
}

// Softer variant specifically for exhale — descending intonation, almost a whisper.
export const CASTILIAN_EXHALE_OPTS: TtsOptions = {
  instructions: 'Habla en español de España con acento castellano. Di la palabra de forma muy suave y serena, casi susurrada, con tono descendente y relajante. Alarga levemente la última sílaba como invitando a soltar el aire.',
}

// English soft exhale equivalent.
export const EXHALE_TTS_OPTS: TtsOptions = {
  instructions: 'Say the word very softly and gently, almost in a whisper, with a falling intonation. Slightly extend the last syllable, as if inviting someone to let go of their breath.',
}

// Composite key for the module-level promise cache and localStorage
function blobCacheKey(text: string, opts?: TtsOptions): string {
  if (!opts) return text
  return `${text}\x00${opts.voice ?? ''}\x00${opts.instructions ?? ''}`
}

function ttsStorageKey(text: string, opts?: TtsOptions): string {
  const base = `pulse-tts-${btoa(encodeURIComponent(text))}`
  if (!opts) return base
  const optsHash = btoa(encodeURIComponent(`${opts.voice ?? ''}||${opts.instructions ?? ''}`))
  return `${base}-${optsHash}`
}

// The persistent TTS cache lives in localStorage under `pulse-tts-*`. It is
// bounded by an LRU budget so it can NEVER fill the ~5 MB origin quota and
// starve other writers — a full localStorage makes every `setItem` throw,
// which previously surfaced as an uncaught QuotaExceededError on unrelated
// pages (e.g. the Zustand persist write on /results). `pulse-tts-lru` holds
// the access order (oldest first); legacy entries written before LRU tracking
// are treated as orphans and evicted first.
const TTS_KEY_PREFIX   = 'pulse-tts-'
const TTS_LRU_INDEX    = 'pulse-tts-lru'
const TTS_BUDGET_BYTES = 1.5 * 1024 * 1024

function readLruIndex(): string[] {
  try {
    const raw = localStorage.getItem(TTS_LRU_INDEX)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((k): k is string => typeof k === 'string') : []
  } catch { return [] }
}

function writeLruIndex(keys: string[]): void {
  try { localStorage.setItem(TTS_LRU_INDEX, JSON.stringify(keys)) } catch { /* ignore */ }
}

function ttsEntryBytes(key: string): number {
  return ((localStorage.getItem(key)?.length) ?? 0) + key.length
}

function allTtsKeys(): string[] {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && k.startsWith(TTS_KEY_PREFIX) && k !== TTS_LRU_INDEX) keys.push(k)
  }
  return keys
}

// Mark `key` as most-recently used (moves it to the end of the LRU order).
function touchLru(key: string): void {
  const index = readLruIndex().filter(k => k !== key)
  index.push(key)
  writeLruIndex(index)
}

// Evict oldest entries until `incomingBytes` fit within the budget.
function evictToFit(incomingBytes: number): void {
  const existing    = allTtsKeys()
  const existingSet = new Set(existing)
  const ordered     = readLruIndex().filter(k => existingSet.has(k))
  const known       = new Set(ordered)
  const orphans     = existing.filter(k => !known.has(k))
  const index       = [...orphans, ...ordered]   // orphans are evicted first
  let total = existing.reduce((sum, k) => sum + ttsEntryBytes(k), 0)
  while (total + incomingBytes > TTS_BUDGET_BYTES && index.length > 0) {
    const oldest = index.shift() as string
    total -= ttsEntryBytes(oldest)
    try { localStorage.removeItem(oldest) } catch { /* ignore */ }
  }
  writeLruIndex(index)
}

function loadCachedBlob(text: string, opts?: TtsOptions): Blob | null {
  try {
    const key = ttsStorageKey(text, opts)
    const b64 = localStorage.getItem(key)
    if (!b64) return null
    touchLru(key)
    const binary = atob(b64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return new Blob([bytes], { type: 'audio/mpeg' })
  } catch { return null }
}

function saveCachedBlob(text: string, blob: Blob, opts?: TtsOptions): void {
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const b64 = (reader.result as string).split(',')[1]
      const key = ttsStorageKey(text, opts)
      const incoming = b64.length + key.length
      if (incoming > TTS_BUDGET_BYTES) return       // single clip too big to cache
      evictToFit(incoming)
      localStorage.setItem(key, b64)
      touchLru(key)
    } catch { /* storage full — ignore */ }
  }
  reader.readAsDataURL(blob)
}

export async function prefetchTtsBlob(text: string, opts?: TtsOptions): Promise<Blob | null> {
  const cached = loadCachedBlob(text, opts)
  if (cached) return cached

  const voice      = opts?.voice ?? 'alloy'
  const instructions = opts?.instructions ?? TTS_INSTRUCTIONS

  try {
    // Always server-side: `${VITE_PROXY_BASE_URL}/openai-tts`, default `/api`
    // (Pulse backend, session cookie, OpenAI key on the server). The browser
    // never holds an OpenAI key.
    const proxyBase = (import.meta.env.VITE_PROXY_BASE_URL as string | undefined) || '/api'
    const res = await fetch(`${proxyBase}/openai-tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice, instructions }),
    })
    if (!res.ok) return null
    const { audio } = await res.json() as { audio: string }
    const binary = atob(audio)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    const blob = new Blob([bytes], { type: 'audio/mpeg' })
    saveCachedBlob(text, blob, opts)
    return blob
  } catch {
    return null
  }
}

let _currentAudio: HTMLAudioElement | null = null

export async function playTtsBlob(blob: Blob): Promise<void> {
  const url = URL.createObjectURL(blob)
  return new Promise(resolve => {
    const audio = new Audio(url)
    _currentAudio = audio
    audio.onended = () => { URL.revokeObjectURL(url); _currentAudio = null; resolve() }
    audio.onerror = () => { URL.revokeObjectURL(url); _currentAudio = null; resolve() }
    void audio.play()
  })
}

export function stopCurrentTts(): void {
  speechSynthesis.cancel()
  if (_currentAudio) { _currentAudio.pause(); _currentAudio = null }
}

export function browserSpeak(text: string, lang = 'es-ES'): Promise<void> {
  return new Promise(resolve => {
    const u = new SpeechSynthesisUtterance(text)
    u.lang    = lang
    u.onend   = () => resolve()
    u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
}

// Module-level prewarm cache: keyed by composite text+opts string.
const _blobCache = new Map<string, Promise<Blob | null>>()

export function prewarmTts(text: string, opts?: TtsOptions): void {
  const key = blobCacheKey(text, opts)
  if (!_blobCache.has(key)) {
    _blobCache.set(key, prefetchTtsBlob(text, opts))
  }
}

export async function getPrewarmedBlob(text: string, opts?: TtsOptions): Promise<Blob | null> {
  const key = blobCacheKey(text, opts)
  return _blobCache.get(key) ?? prefetchTtsBlob(text, opts)
}

export function clearTtsCache(text?: string, opts?: TtsOptions): void {
  if (text) {
    _blobCache.delete(blobCacheKey(text, opts))
  } else {
    _blobCache.clear()
  }
}
