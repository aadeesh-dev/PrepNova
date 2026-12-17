"use client";

/**
 * UniversalInput — drop-in replacement for <ChatInput>.
 *
 * Extends the existing chat input bar with two zero-cost input engines:
 *   1. 🎤 Voice (Web Speech API — no backend, no cost)
 *   2. 🤟 Sign Language (MediaPipe Hands via CDN + Web Worker)
 *
 * Architecture:
 *   • ChatInput is reused as-is for text + file + model selection
 *   • useVoiceInput / useSignLanguage hooks drive each engine
 *   • Transcripts are injected into ChatInput via a stable { key, text } token
 *   • WebcamCanvas is lazy-loaded (next/dynamic) so it's never bundled on initial load
 *   • All interactive controls meet WCAG 2.1 AA: aria-label, aria-pressed, aria-live
 *
 * Drop-in usage (ChatInterface.tsx):
 *   - <ChatInput onSend={handleSend} isLoading={isLoading} />
 *   + <UniversalInput onSend={handleSend} isLoading={isLoading} />
 */

import { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, Camera, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatInput } from "./ChatInput";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { useSignLanguage } from "@/hooks/useSignLanguage";

// ── Lazy-load camera UI — excluded from initial JS bundle ─────────────────────
const WebcamCanvas = dynamic(
  () => import("./WebcamCanvas").then((m) => m.WebcamCanvas),
  { ssr: false, loading: () => null },
);

// ── Types (mirrors ChatInput's onSend signature exactly) ──────────────────────

interface FilePreview {
  id: string;
  fileName: string;
  fileType: string;
  mimeType: string;
  fileSize: number;
  fileUrl: string;
}

interface UniversalInputProps {
  onSend: (
    message: string,
    attachments: FilePreview[],
    model?: string,
    provider?: string,
  ) => void;
  /** Called when the user clicks the Stop button during AI streaming. */
  onStop?: () => void;
  isLoading: boolean;
  disabled?: boolean;
}

/** Stable token used to inject text into ChatInput.
 *  The key increment guarantees the same phrase can be injected twice. */
interface InjectToken {
  key: number;
  text: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function UniversalInput({ onSend, onStop, isLoading, disabled }: UniversalInputProps) {
  // Token fed into ChatInput to append transcribed text
  const [injectToken, setInjectToken] = useState<InjectToken | null>(null);
  const injectCounter = useRef(0);

  // Declare these before inject so they're in scope when the callback is defined
  const [trackedGlosses, setTrackedGlosses] = useState<string[]>([]);
  const [translating, setTranslating] = useState(false);

  const inject = useCallback((text: string) => {
    setInjectToken({ key: ++injectCounter.current, text });
    setTrackedGlosses(prev => [...prev, text]);
  }, []);

  const handleTranslateASL = async () => {
    if (trackedGlosses.length === 0) return;
    setTranslating(true);
    try {
      const response = await fetch("/api/asl-translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ glosses: trackedGlosses }),
      });
      const data = await response.json();
      if (data.sentence) {
        // Clear the tracked glosses and inject the parsed sentence!
        setTrackedGlosses([]);
        // Force the injection as a new bulk sentence, which is useful 
        // to show the LLM transformation. (Normally, you'd replace the input 
        // entirely, but for the hackathon appending is fine).
        setInjectToken({ key: ++injectCounter.current, text: `\n[Translated]: ${data.sentence}` });
      }
    } catch (err) {
      console.error("Failed to translate ASL:", err);
    } finally {
      setTranslating(false);
    }
  };

  // ── Voice engine ────────────────────────────────────────────────────────
  const voice = useVoiceInput({
    onTranscript: (text, isFinal) => {
      if (isFinal) inject(text);
    },
  });

  // ── Sign language engine ────────────────────────────────────────────────
  // Refs owned here so they survive re-renders; passed to hook + WebcamCanvas
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const sign = useSignLanguage({
    onGesture: (gesture) => inject(gesture),
    videoRef,
    canvasRef,
  });

  // ── Derived state for UI ────────────────────────────────────────────────
  const isVoiceActive  = voice.state === "listening";
  const isSignActive   = sign.state === "watching" || sign.state === "loading";
  const isSignError    = sign.state === "error" || sign.state === "permissions-denied";

  return (
    <div className="flex flex-col gap-2 bg-white dark:bg-gray-900">

      {/* ── Webcam panel (lazy — zero cost when sign is idle) ──────────── */}
      {isSignActive && (
        <div className="px-4">
            <WebcamCanvas
              state={sign.state}
              currentGesture={sign.currentGesture}
              videoRef={videoRef}
              canvasRef={canvasRef}
            />
        </div>
      )}

      {/* ── Interim voice transcript pill ───────────────────────────────── */}
      {voice.interimTranscript && (
        <div className="px-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 px-3 py-1 text-sm text-indigo-500 dark:text-indigo-400">
            <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse flex-shrink-0" aria-hidden="true" />
            <span className="italic truncate max-w-xs">{voice.interimTranscript}</span>
          </div>
        </div>
      )}

      {/* ── Permissions / CDN error banners ───────────────────────────── */}
      {voice.state === "error" && (
        <div role="alert" className="px-4">
          <div className="flex items-center gap-2 rounded-xl bg-[#1E293B] border border-red-500/40 px-3 py-2 text-xs text-red-400 font-medium">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            Microphone error — check browser permissions and try again.
          </div>
        </div>
      )}
      {sign.state === "permissions-denied" && (
        <div role="alert" className="px-4">
          <div className="flex items-center gap-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
            <Camera className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            Camera access blocked. Open{" "}
            <strong>browser settings → Site permissions → Camera</strong>{" "}
            and allow access for this site, then click Sign again.
          </div>
        </div>
      )}
      {sign.state === "error" && (
        <div role="alert" className="px-4">
          <div className="flex items-center gap-2 rounded-xl bg-[#1E293B] border border-red-500/40 px-3 py-2 text-xs text-red-400 font-medium">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            Could not load sign language engine (CDN unreachable). Check your internet connection and click Sign to retry.
          </div>
        </div>
      )}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {isVoiceActive && "Voice input active. Speak now."}
        {voice.state === "nomatch" && "No speech detected. Try again."}
        {voice.state === "error"   && "Voice input error. Please retry."}
        {sign.state === "loading"  && "Loading sign language engine."}
        {sign.state === "watching" && "Sign language camera active."}
        {sign.currentGesture      && `Gesture detected: ${sign.currentGesture}`}
        {sign.state === "error"    && "Camera unavailable."}
      </div>


      {/* ASL LLM Grammar Polish button - displays only when ASL words are buffered */}
      {trackedGlosses.length > 0 && !isSignActive && (
        <div className="px-4">
          <Button 
            onClick={handleTranslateASL}
            disabled={translating}
            size="sm" 
            className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-medium rounded-xl min-h-[44px] flex items-center justify-center gap-2 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
          >
            {translating ? (
              <>
                <span className="w-4 h-4 border-2 border-white dark:border-zinc-900 border-t-transparent rounded-full animate-spin" />
                Polishing grammar...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Convert {trackedGlosses.length} ASL Signs to English
              </>
            )}
          </Button>
        </div>
      )}

      {/* ── ChatInput — receives injected transcript tokens + inline a11y controls ── */}
      <ChatInput
        onSend={onSend}
        onStop={onStop}
        isLoading={isLoading}
        disabled={disabled}
        injectText={injectToken}
        a11y={{
          voice: voice.isSupported ? {
            isSupported: voice.isSupported,
            isActive: isVoiceActive,
            isDisabled: isSignActive,
            toggle: voice.toggle,
          } : undefined,
          sign: sign.isSupported ? {
            isSupported: sign.isSupported,
            isActive: isSignActive,
            isError: isSignError,
            isDisabled: isVoiceActive,
            toggle: sign.toggle,
          } : undefined,
        }}
      />
    </div>
  );
}
