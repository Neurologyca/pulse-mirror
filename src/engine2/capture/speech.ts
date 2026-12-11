import {
  browserSpeak,
  CASTILIAN_SURVEY_TTS_OPTS,
  getPrewarmedBlob,
  playTtsBlob,
  prewarmTts,
  stopCurrentTts,
  type TtsOptions,
} from '../../lib/audio/ttsPlayer'
import type { PulseLanguage } from '../backendTypes'

function ttsOptions(lang: PulseLanguage): TtsOptions | undefined {
  return lang === 'es' ? CASTILIAN_SURVEY_TTS_OPTS : undefined
}

/** Starts fetching the audio of the questions before they are needed. */
export function prewarmQuestions(texts: string[], lang: PulseLanguage): void {
  for (const text of texts) prewarmTts(text, ttsOptions(lang))
}

/** Reads a question aloud; resolves when it finishes. Falls back to the
 *  browser's voice when the TTS service is unavailable, and never rejects:
 *  a silent question must not stop the capture. */
export async function speakQuestion(text: string, lang: PulseLanguage): Promise<void> {
  try {
    const blob = await getPrewarmedBlob(text, ttsOptions(lang))
    if (blob) return await playTtsBlob(blob)
    return await browserSpeak(text, lang === 'es' ? 'es-ES' : 'en-US')
  } catch {
    // Nothing to do: the step still runs on its own clock.
  }
}

export function stopSpeaking(): void {
  stopCurrentTts()
}
