// Camera and microphone selection for the Engine 2.0 capture.
//
// The SDK's { type: 'webcam' } source always opens the default devices. To use
// a chosen one, CapturePage opens the stream here and hands it to the SDK as
// { type: 'stream' }. The SDK does not stop a caller's stream: stopStream() it.

export interface DeviceOption {
  id: string
  label: string
}

export interface CaptureDevices {
  cameras: DeviceOption[]
  mics: DeviceOption[]
}

// Chrome lists these virtual entries on top of the real audio devices.
const VIRTUAL_IDS = new Set(['default', 'communications'])

// The audio the SDK requests for its own webcam source: unprocessed voice, so
// the transcription hears the person as recorded.
const RAW_AUDIO: MediaTrackConstraints = {
  autoGainControl: false,
  noiseSuppression: false,
  echoCancellation: false,
}

/** Real cameras and microphones. Without permission the browser hides their ids, so they are left out. */
export async function listCaptureDevices(): Promise<CaptureDevices> {
  if (!navigator.mediaDevices?.enumerateDevices) return { cameras: [], mics: [] }
  const all = await navigator.mediaDevices.enumerateDevices()
  const pick = (kind: MediaDeviceKind) =>
    all
      .filter((d) => d.kind === kind && d.deviceId && !VIRTUAL_IDS.has(d.deviceId))
      .map((d) => ({ id: d.deviceId, label: d.label }))
  return { cameras: pick('videoinput'), mics: pick('audioinput') }
}

/** True when the person picked a device the SDK's default webcam source would not open. */
export function needsCustomStream(cameraId: string, micId: string, audio: boolean): boolean {
  return cameraId !== '' || (audio && micId !== '')
}

/** Opens the chosen camera (and microphone when the session transcribes). Empty id = system default. */
export function openCaptureStream({ cameraId, micId, audio }: { cameraId: string; micId: string; audio: boolean }): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    video: cameraId ? { deviceId: { exact: cameraId } } : true,
    audio: audio ? { ...RAW_AUDIO, ...(micId ? { deviceId: { exact: micId } } : {}) } : false,
  })
}

export function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop())
}
