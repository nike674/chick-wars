"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Live camera view (phone back camera or PC webcam) with a frame to aim at.
 * Gives back the photo as a canvas. If the camera can't be opened, it explains
 * why and offers a button for the phone's normal camera app / choosing a photo.
 * (That button must be pressed by the person – browsers block opening it by itself.)
 */
export default function CameraModal({
  labels,
  onPhoto,
  onClose,
  onFallback,
}: {
  labels: Record<string, string>;
  onPhoto: (photo: HTMLCanvasElement) => void;
  onClose: () => void;
  onFallback: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (typeof navigator.mediaDevices?.getUserMedia !== "function") throw new Error("unsupported");
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        setReady(true);
      } catch (e) {
        if (cancelled) return;
        const name = e instanceof Error ? e.name : "";
        setProblem(
          name === "NotAllowedError" || name === "SecurityError"
            ? labels.camBlocked
            : name === "NotFoundError" || name === "OverconstrainedError"
              ? labels.camNone
              : name === "NotReadableError" || name === "AbortError"
                ? labels.camBusy
                : labels.camFailed,
        );
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [labels]);

  if (problem)
    return (
      <div role="dialog" aria-modal="true" aria-label={labels.scan} className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4">
        <div className="w-full max-w-md rounded-3xl bg-surface p-6 text-text">
          <p className="text-4xl" aria-hidden>📷</p>
          <p className="mt-2 font-bold">{problem}</p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                onFallback(); // runs inside the tap, so the browser allows it
                onClose();
              }}
              className="rounded-full bg-green px-5 py-3 font-extrabold text-on-green hover:bg-green-hover"
            >
              📷 {labels.camApp}
            </button>
            <button type="button" onClick={onClose} className="rounded-full border border-line px-5 py-3 font-bold hover:bg-surface-2">
              {labels.cancel}
            </button>
          </div>
        </div>
      </div>
    );

  function take() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    onPhoto(canvas);
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={labels.scan} className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="relative min-h-0 flex-1">
        <video ref={videoRef} playsInline muted className="h-full w-full object-contain" />
        {/* Aiming frame */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="aspect-[3/4] h-[70%] max-w-[85%] rounded-2xl border-4 border-dashed border-white/80" />
        </div>
        <p className="absolute inset-x-0 top-0 bg-black/50 p-3 text-center font-bold text-white">{labels.scanTip}</p>
      </div>
      <div className="flex items-center justify-center gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={onClose} className="rounded-full border border-white/40 px-5 py-3 font-extrabold text-white">
          {labels.cancel}
        </button>
        <button
          type="button"
          onClick={take}
          disabled={!ready}
          className="rounded-full bg-yellow px-8 py-4 text-lg font-black text-[#2a2418] disabled:opacity-50"
        >
          📸 {labels.takePhoto}
        </button>
      </div>
    </div>
  );
}
