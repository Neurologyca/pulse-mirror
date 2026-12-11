import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { AnalyzeAnswer } from '@neurologyca/capture'
import { askInterpretation, knownFinalOutcome, rememberFinalOutcome } from '../../engine2/results/askInterpretation'

function answer(over: Partial<AnalyzeAnswer>): AnalyzeAnswer {
  return { interpretation: null, fromCache: null, raw: {}, inProgress: false, retryAfterMs: null, ...over }
}

const noWait = vi.fn(async () => undefined)

describe('askInterpretation', () => {
  beforeEach(() => {
    noWait.mockClear()
    localStorage.clear()
  })

  it('asks again while Engine is still interpreting (202), waiting retryAfterMs', async () => {
    const ask = vi
      .fn<() => Promise<AnalyzeAnswer>>()
      .mockResolvedValueOnce(answer({ inProgress: true, retryAfterMs: 12_000 }))
      .mockResolvedValueOnce(answer({ interpretation: 'text', raw: { metadata: { status: 'complete' } } }))
    const outcome = await askInterpretation(ask, { wait: noWait })
    expect(outcome.state).toBe('ready')
    expect(ask).toHaveBeenCalledTimes(2)
    expect(noWait).toHaveBeenCalledWith(12_000)
  })

  it('waits about 30 s when Engine gives no retryAfterMs, and stops after the tries', async () => {
    const ask = vi.fn(async () => answer({ inProgress: true }))
    const outcome = await askInterpretation(ask, { wait: noWait, tries: 3 })
    expect(outcome.state).toBe('interpreting')
    expect(ask).toHaveBeenCalledTimes(3)
    expect(noWait).toHaveBeenCalledWith(30_000)
  })

  it('treats Measurement (409 PROTOCOL_NOT_ANALYSED) as the normal end, without retrying', async () => {
    const ask = vi.fn(async () => {
      throw Object.assign(new Error('not analysed'), { code: 'E_CONFLICT', reason: 'PROTOCOL_NOT_ANALYSED' })
    })
    expect((await askInterpretation(ask, { wait: noWait })).state).toBe('not-interpreted')
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('never retries a failed analysis (AnalysisFailedError or metadata.status failed)', async () => {
    const thrown = vi.fn(async () => {
      throw Object.assign(new Error('failed'), { code: 'E_ANALYSIS_FAILED' })
    })
    expect((await askInterpretation(thrown, { wait: noWait })).state).toBe('failed')
    expect(thrown).toHaveBeenCalledTimes(1)

    const placeholder = vi.fn(async () => answer({ interpretation: 'x', raw: { payload: { metadata: { status: 'failed' } } } }))
    expect((await askInterpretation(placeholder, { wait: noWait })).state).toBe('failed')
  })

  it('compares errors by code, not by message', async () => {
    const ask = vi.fn(async () => {
      throw Object.assign(new Error('E_ANALYSIS_FAILED'), { code: 'E_NETWORK' })
    })
    expect((await askInterpretation(ask, { wait: noWait })).state).toBe('error')
  })

  it('remembers a degraded interpretation (billed on every ask) and forgets it once one comes out complete', () => {
    rememberFinalOutcome('up|pm', { state: 'ready', answer: answer({ interpretation: 'x', raw: { metadata: { status: 'degraded' } } }) })
    expect(knownFinalOutcome('up|pm')).toBe('degraded')
    rememberFinalOutcome('up|pm', { state: 'ready', answer: answer({ interpretation: 'x', raw: { metadata: { status: 'complete' } } }) })
    expect(knownFinalOutcome('up|pm')).toBeNull()
  })

  it('does not remember a complete interpretation (Engine serves it from the cache)', () => {
    rememberFinalOutcome('up|pm', { state: 'ready', answer: answer({ interpretation: 'x', raw: { metadata: { status: 'complete' } } }) })
    expect(localStorage.getItem('pulse-interpretation-final') ?? '{}').toBe('{}')
  })

  it('remembers only final outcomes, so a failed pair is never asked again', () => {
    rememberFinalOutcome('up|pm', { state: 'interpreting' })
    expect(knownFinalOutcome('up|pm')).toBeNull()
    rememberFinalOutcome('up|pm', { state: 'failed' })
    expect(knownFinalOutcome('up|pm')).toBe('failed')
  })
})
