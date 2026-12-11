import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import * as faceapi from "@vladmandic/face-api";

const tf = faceapi.tf;
import { getStream } from "../../lib/capture/cameraControl";

const CENTER_THRESHOLD = 0.1; // face center within 10% of frame width (horizontal)
const CENTER_THRESHOLD_Y = 0.2; // face center within 20% of frame height (vertical)
const FACE_MIN_RATIO = 0.15; // too far if face width < 15% of frame
const FACE_MAX_RATIO = 0.5; // too close if face width > 50% of frame
const FACE_MIN_ASPECT = 0.75; // width/height ratio — below this → face is rotated (lower = more permissive)
const LUM_DARK = 40; // avg luminance < 40 → too dark
const LUM_BRIGHT = 210; // avg luminance > 210 → overexposed
const SAMPLE_W = 80;
const SAMPLE_H = 60;
const DETECT_MS = 300;

export type FaceStatus =
  | "loading"
  | "dark"
  | "bright"
  | "toofar"
  | "tooclose"
  | "offcenter"
  | "centered";

interface Props {
  onStatusChange?: (status: FaceStatus) => void;
}

function sampleLuminance(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): number {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return 128;
  ctx.drawImage(video, 0, 0, SAMPLE_W, SAMPLE_H);
  const data = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return sum / (SAMPLE_W * SAMPLE_H);
}

export default function CameraCenter({ onStatusChange }: Props) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onPlayingRef = useRef<(() => void) | null>(null);
  const callbackRef = useRef(onStatusChange);
  callbackRef.current = onStatusChange;

  const [status, setStatus] = useState<FaceStatus>("loading");

  useEffect(() => {
    callbackRef.current?.(status);
  }, [status]);

  useEffect(() => {
    let cancelled = false;
    let attachTimer: ReturnType<typeof setTimeout> | null = null;

    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = SAMPLE_W;
    sampleCanvas.height = SAMPLE_H;

    async function setup() {
      await (tf as unknown as { ready(): Promise<void> }).ready();
      await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
      if (cancelled) return;

      const video = videoRef.current;
      if (!video) return;

      function tryAttach() {
        const s = getStream();
        if (video && s) {
          video.srcObject = s;
        } else if (!cancelled) {
          attachTimer = setTimeout(tryAttach, 200);
        }
      }
      tryAttach();

      function onPlaying() {
        if (cancelled) return;
        intervalRef.current = setInterval(async () => {
          if (
            !video ||
            video.paused ||
            video.ended ||
            !video.videoWidth ||
            cancelled
          )
            return;

          // 1. Brightness check
          const lum = sampleLuminance(video, sampleCanvas);
          if (lum < LUM_DARK) {
            setStatus("dark");
            return;
          }
          if (lum > LUM_BRIGHT) {
            setStatus("bright");
            return;
          }

          // 2. Face detection
          const det = await faceapi.detectSingleFace(
            video,
            new faceapi.TinyFaceDetectorOptions({ inputSize: 224 }),
          );

          if (!det) {
            setStatus("toofar");
            return;
          }

          // 3. Face size check
          const ratio = det.box.width / video.videoWidth;
          if (ratio < FACE_MIN_RATIO) {
            setStatus("toofar");
            return;
          }
          if (ratio > FACE_MAX_RATIO) {
            setStatus("tooclose");
            return;
          }

          // 4. Rotation check — aspect ratio drops when face yaws
          const faceAspect = det.box.width / det.box.height;
          if (faceAspect < FACE_MIN_ASPECT) {
            setStatus("offcenter");
            return;
          }

          // 5. Centering check (horizontal + vertical)
          const cx = det.box.x + det.box.width / 2;
          const cy = det.box.y + det.box.height / 2;
          const diffX = Math.abs(cx - video.videoWidth / 2);
          const diffY = Math.abs(cy - video.videoHeight / 2);
          setStatus(
            diffX <= video.videoWidth * CENTER_THRESHOLD &&
              diffY <= video.videoHeight * CENTER_THRESHOLD_Y
              ? "centered"
              : "offcenter",
          );
        }, DETECT_MS);
      }

      onPlayingRef.current = onPlaying;
      video.addEventListener("playing", onPlaying);
    }

    setup();

    return () => {
      cancelled = true;
      if (attachTimer) clearTimeout(attachTimer);
      if (intervalRef.current) clearInterval(intervalRef.current);
      const video = videoRef.current;
      if (video && onPlayingRef.current) {
        video.removeEventListener("playing", onPlayingRef.current);
      }
    };
  }, []);

  const showGuide = status === "offcenter" || status === "toofar";

  const labelKey: Record<Exclude<FaceStatus, "loading">, string> = {
    centered: "faceCentered",
    offcenter: "faceOffCenter",
    dark: "faceDark",
    bright: "faceBright",
    toofar: "faceTooFar",
    tooclose: "faceTooClose",
  };

  return (
    <div className="relative w-full h-full">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          transform: "scaleX(-1)",
          display: "block",
          width: "100%",
          height: "100%",
          objectFit: "cover",
        }}
      />

      {showGuide && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <mask id="face-guide-mask">
              <rect width="100%" height="100%" fill="white" />
              <ellipse cx="50%" cy="50%" rx="22%" ry="38%" fill="black" />
            </mask>
          </defs>
          <rect
            width="100%"
            height="100%"
            fill="rgba(0,0,0,0.45)"
            mask="url(#face-guide-mask)"
          />
          <ellipse
            cx="50%"
            cy="50%"
            rx="22%"
            ry="38%"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="3"
            strokeDasharray="10 5"
          />
        </svg>
      )}

      {status !== "loading" && (
        <div
          className={`absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap px-5 py-2 rounded-full text-sm font-semibold shadow-lg transition-colors ${
            status === "centered"
              ? "bg-green-500/90 text-white"
              : "bg-amber-500/90 text-white"
          }`}
        >
          {t(labelKey[status])}
        </div>
      )}
    </div>
  );
}
