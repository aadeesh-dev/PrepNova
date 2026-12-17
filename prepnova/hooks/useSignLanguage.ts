"use client";

/**
 * useSignLanguage — MediaPipe Hands powered sign language input hook.
 *
 * Why script-tag loading instead of `import { Hands } from "@mediapipe/hands"`:
 *   @mediapipe/hands ships a UMD-IIFE bundle with NO ES module exports.
 *   Turbopack rejects named imports from it at build time ("module has no exports").
 *   The IIFE sets window.Hands when executed as a browser script — so we load it
 *   via a <script> tag (from /public/mediapipe/hands.js — LOCAL, no CDN) and then
 *   cast window.Hands with the TypeScript types from index.d.ts.
 *
 * Asset pipeline (all local, zero CDN):
 *   /public/mediapipe/hands.js            — the IIFE entry (sets window.Hands)
 *   /public/mediapipe/*.wasm / *.data     — WASM + binary assets
 *   All files copied from node_modules/@mediapipe/hands at install time.
 */

// Type-only import — no runtime bundle impact, provides TypeScript types for
// window.Hands and Results without importing the UMD JS.
import type { Hands as HandsType, Results } from "@mediapipe/hands";
import { useCallback, useEffect, useRef, useState } from "react";
import { ASL_ESTIMATOR } from "../utils/aslSigns";

// ── Types ─────────────────────────────────────────────────────────────────────

export type SignState =
  | "idle"
  | "loading"
  | "watching"
  | "error"
  | "permissions-denied";

export interface UseSignLanguageOptions {
  onGesture: (gesture: string) => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

export interface UseSignLanguageReturn {
  state: SignState;
  currentGesture: string;
  start: () => Promise<void>;
  stop: () => void;
  toggle: () => void;
  isSupported: boolean;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const GESTURE_COOLDOWN_MS   = 1000; 
const CONFIDENCE_THRESHOLD  = 8.5; // Fingerpose confidence > 8.5 out of 10
const LOCAL_HANDS_SCRIPT    = "/mediapipe/hands.js";
const LOCAL_MEDIAPIPE_BASE  = "/mediapipe";

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useSignLanguage({
  onGesture,
  canvasRef,
  videoRef,
}: UseSignLanguageOptions): UseSignLanguageReturn {
  const [state, setState]           = useState<SignState>("idle");
  const [currentGesture, setCurrentGesture] = useState("");

  // SSR-safe support check
  const [isSupported, setIsSupported] = useState(false);
  useEffect(() => {
    setTimeout(() => {
      setIsSupported(
        typeof navigator !== "undefined" &&
        typeof navigator.mediaDevices?.getUserMedia === "function",
      );
    }, 0);
  }, []);

  const handsRef    = useRef<HandsType | null>(null);
  const streamRef   = useRef<MediaStream | null>(null);
  const rafRef      = useRef<number>(0);
  const isActiveRef = useRef(false);

  // Maintain cooldowns between detected gestures
  const lastGestureRef = useRef<{ name: string; at: number }>({ name: "", at: 0 });

  const onGestureRef = useRef(onGesture);
  useEffect(() => { onGestureRef.current = onGesture; }, [onGesture]);

  // ── stop ─────────────────────────────────────────────────────────────────
  const stop = useCallback(() => {
    isActiveRef.current = false;
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    try { handsRef.current?.close(); } catch { /* already closed */ }
    handsRef.current = null;
    setCurrentGesture("");
    setState("idle");
    if (videoRef.current) videoRef.current.srcObject = null;
    if (canvasRef.current) {
      canvasRef.current
        .getContext("2d")
        ?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }, [videoRef, canvasRef]);

  // ── start ─────────────────────────────────────────────────────────────────
  const start = useCallback(async () => {
    if (state === "watching" || state === "loading") return;
    setState("loading");

    try {
      // 1. Load hands.js from /public (sets window.Hands) — local, no CDN
      await loadLocalHandsScript();

      // 2. Camera permission
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // 3. Instantiate window.Hands (typed via import type)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const HandsClass = (window as any).Hands as typeof HandsType;
      const hands = new HandsClass({
        locateFile: (file: string) => `${LOCAL_MEDIAPIPE_BASE}/${file}`,
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.5,
      });

      hands.onResults((results: Results) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const lm = results.multiHandLandmarks?.[0];
        if (!lm) { setCurrentGesture(""); return; }
        drawSkeleton(ctx, lm, canvas.width, canvas.height);

        // ── Fingerpose Estimation ──
        // Convert MediaPipe [0..1] coords to Fingerpose pixel-style coords (using arbitrary plane size)
        const processedLandmarks = lm.map(pt => [pt.x * 640, pt.y * 480, pt.z]);
        
        const gesture = ASL_ESTIMATOR.estimate(processedLandmarks, CONFIDENCE_THRESHOLD);
        
        if (gesture.gestures.length > 0) {
          // Find the gesture with the highest confidence score
          const bestMatch = gesture.gestures.reduce((p, c) => (p.score > c.score ? p : c));
          const now = Date.now();
          
          // Check cooldown so we don't spam 60 times a second
          if (bestMatch.name !== lastGestureRef.current.name || now - lastGestureRef.current.at >= GESTURE_COOLDOWN_MS) {
              
            const displayName = bestMatch.name === "thumbs_up" ? "👍 Thumbs Up" : bestMatch.name;
              
            lastGestureRef.current = { name: bestMatch.name, at: now };
            setCurrentGesture(displayName);
            onGestureRef.current(displayName);
          }
        }
      });

      await hands.initialize();
      handsRef.current = hands;

      // 4. rAF detection loop
      isActiveRef.current = true;
      const detect = async () => {
        if (!isActiveRef.current) return;
        if (videoRef.current && handsRef.current) {
          await handsRef.current.send({ image: videoRef.current });
        }
        if (isActiveRef.current) {
          rafRef.current = requestAnimationFrame(detect);
        }
      };

      setState("watching");
      detect();
    } catch (err) {
      const isDenied =
        err instanceof DOMException &&
        (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
      if (isDenied) {
        console.warn("[Sign] Camera permission denied.");
        setState("permissions-denied");
      } else {
        console.error("[Sign] Failed to start:", err);
        setState("error");
      }
      isActiveRef.current = false;
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
      handsRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    }
  }, [state, videoRef, canvasRef]);

  const toggle = useCallback(() => {
    if (state === "watching") stop();
    else start();
  }, [state, start, stop]);

  useEffect(() => {
    return () => {
      isActiveRef.current = false;
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, []);

  return { state, currentGesture, start, stop, toggle, isSupported };
}

// ── Script loader ─────────────────────────────────────────────────────────────

function loadLocalHandsScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((window as any).Hands) { resolve(); return; }
    document.querySelectorAll(`script[src="${LOCAL_HANDS_SCRIPT}"]`).forEach(el => el.remove());
    const s = document.createElement("script");
    s.src = LOCAL_HANDS_SCRIPT;
    s.onload  = () => resolve();
    s.onerror = () => reject(new Error("Failed to load /public/mediapipe/hands.js"));
    document.head.appendChild(s);
  });
}

// ── Hand skeleton renderer ────────────────────────────────────────────────────

const CONNECTIONS: [number, number][] = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [0,9],[9,10],[10,11],[11,12],
  [0,13],[13,14],[14,15],[15,16],
  [0,17],[17,18],[18,19],[19,20],
  [5,9],[9,13],[13,17],
];

function drawSkeleton(ctx: CanvasRenderingContext2D, lm: Results["multiHandLandmarks"][0], w: number, h: number) {
  ctx.strokeStyle = "rgba(129,140,248,0.85)";
  ctx.lineWidth = 2;
  for (const [a, b] of CONNECTIONS) {
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.fillStyle = "#818cf8";
  for (const p of lm) {
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
