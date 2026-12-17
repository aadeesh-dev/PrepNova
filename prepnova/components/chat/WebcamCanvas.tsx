"use client";

import type { SignState } from "@/hooks/useSignLanguage";

/**
 * WebcamCanvas — purely presentational.
 *
 * Renders the camera feed + MediaPipe landmark overlay + status badges.
 * Both refs are owned by the parent (useSignLanguage) so lifecycle is managed there.
 * aria-hidden on all visuals because the ARIA live region in UniversalInput
 * already announces gestures to screen readers.
 */

interface WebcamCanvasProps {
  state: SignState;
  currentGesture: string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

export function WebcamCanvas({
  state,
  currentGesture,
  videoRef,
  canvasRef,
}: WebcamCanvasProps) {
  if (state === "idle") return null;

  return (
    <div
      className="relative rounded-2xl overflow-hidden border border-indigo-500/30 bg-gray-900 shadow-2xl shadow-indigo-500/20 w-64"
      aria-hidden="true"
    >
      {/* Live camera feed */}
      <video
        ref={videoRef}
        className="w-full aspect-[4/3] object-cover opacity-80"
        autoPlay
        playsInline
        muted
      />

      {/* MediaPipe landmark overlay — drawn by the hook */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        width={256}
        height={192}
      />

      {/* Loading spinner */}
      {state === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900/80 gap-2">
          <div className="w-7 h-7 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-[11px] text-indigo-300 font-medium">
            Loading MediaPipe…
          </span>
        </div>
      )}

      {/* "Watching" badge */}
      {state === "watching" && (
        <div className="absolute top-2 right-2 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm rounded-full px-2 py-0.5">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
          <span className="text-[10px] text-white font-semibold tracking-wide">
            WATCHING
          </span>
        </div>
      )}

      {/* Error badge */}
      {state === "error" && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80">
          <span className="text-xs text-red-400 px-3 text-center">
            Camera unavailable
          </span>
        </div>
      )}

      {/* Detected gesture label */}
      {currentGesture && state === "watching" && (
        <div className="absolute bottom-4 inset-x-0 bg-gradient-to-t from-gray-900 via-gray-900/70 to-transparent px-3 pt-4 pb-2">
          <p className="text-center text-white font-semibold text-sm leading-none">
            {currentGesture}
          </p>
        </div>
      )}
    </div>
  );
}
