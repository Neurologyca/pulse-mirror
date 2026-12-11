// Manages the browser camera stream — equivalent to CamController in Flutter
// Works with the native browser API: navigator.mediaDevices.getUserMedia

let stream: MediaStream | null = null;

// Requests camera access and starts the video stream at 640x480 30fps
export async function initCamera(): Promise<boolean> {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, frameRate: 30 },
      audio: false,
    });
    return true;
  } catch {
    return false;
  }
}

// Switches to a different camera by deviceId; notifies CameraCapture via custom event
export async function switchCamera(deviceId: string): Promise<boolean> {
  try {
    stream?.getTracks().forEach((t) => t.stop());
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        deviceId: { exact: deviceId },
        width: 640,
        height: 480,
        frameRate: 30,
      },
      audio: false,
    });
    window.dispatchEvent(new CustomEvent("camera-stream-changed"));
    return true;
  } catch {
    return false;
  }
}

// Returns the active stream so the video element can display it
export function getStream(): MediaStream | null {
  return stream;
}

// Registers an externally-opened stream so CameraCenter can use it
export function setStream(s: MediaStream | null): void {
  stream = s;
}

// Stops the camera and releases the hardware
export function releaseCamera(): void {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}
