import { afterEach, describe, expect, it, vi } from 'vitest'
import { listCaptureDevices, needsCustomStream, openCaptureStream } from '../../engine2/capture/mediaDevices'

function device(kind: MediaDeviceKind, deviceId: string, label = ''): MediaDeviceInfo {
  return { kind, deviceId, label, groupId: '', toJSON: () => ({}) } as MediaDeviceInfo
}

function mockMediaDevices(impl: Partial<MediaDevices>) {
  Object.defineProperty(navigator, 'mediaDevices', { value: impl, configurable: true })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('listCaptureDevices', () => {
  it('keeps real devices and drops virtual and permission-less entries', async () => {
    mockMediaDevices({
      enumerateDevices: vi.fn().mockResolvedValue([
        device('videoinput', 'cam-1', 'Built-in'),
        device('videoinput', 'cam-2', 'USB'),
        device('audioinput', 'default', 'Default'),
        device('audioinput', 'communications', 'Communications'),
        device('audioinput', 'mic-1', 'Headset'),
        device('audioinput', ''),
        device('audiooutput', 'spk-1', 'Speakers'),
      ]),
    })
    const list = await listCaptureDevices()
    expect(list.cameras.map((d) => d.id)).toEqual(['cam-1', 'cam-2'])
    expect(list.mics.map((d) => d.id)).toEqual(['mic-1'])
  })
})

describe('needsCustomStream', () => {
  it('uses the SDK webcam source while everything is default', () => {
    expect(needsCustomStream('', '', true)).toBe(false)
  })
  it('ignores a chosen microphone when the session does not record audio', () => {
    expect(needsCustomStream('', 'mic-1', false)).toBe(false)
  })
  it('opens its own stream for a chosen camera or a used microphone', () => {
    expect(needsCustomStream('cam-2', '', false)).toBe(true)
    expect(needsCustomStream('', 'mic-1', true)).toBe(true)
  })
})

describe('openCaptureStream', () => {
  it('requests the exact devices with the SDK raw audio setup', async () => {
    const getUserMedia = vi.fn().mockResolvedValue({})
    mockMediaDevices({ getUserMedia })
    await openCaptureStream({ cameraId: 'cam-2', micId: 'mic-1', audio: true })
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { deviceId: { exact: 'cam-2' } },
      audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: false, deviceId: { exact: 'mic-1' } },
    })
  })
  it('opens no audio when the session does not transcribe', async () => {
    const getUserMedia = vi.fn().mockResolvedValue({})
    mockMediaDevices({ getUserMedia })
    await openCaptureStream({ cameraId: 'cam-2', micId: 'mic-1', audio: false })
    expect(getUserMedia).toHaveBeenCalledWith({ video: { deviceId: { exact: 'cam-2' } }, audio: false })
  })
})
