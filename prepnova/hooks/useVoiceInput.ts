"use client";

// ── Local Web Speech API types ────────────────────────────────────────────────
// The Web Speech API is not in TypeScript's standard lib yet. We declare only
// the surface we actually use so we avoid `any` without pulling in a third-party
// @types package at the cost of a runtime import.
interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: { readonly transcript: string };
}
interface SpeechRecognitionResultList {
  readonly length: number;
  readonly resultIndex: number;
  [index: number]: SpeechRecognitionResult;
}
interface SpeechRecognitionEventLocal extends Event {
  readonly results: SpeechRecognitionResultList;
  readonly resultIndex: number;
}
interface SpeechRecognitionErrorEventLocal extends Event {
  readonly error: string;
}
interface WebSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLocal) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLocal) => void) | null;
  onnomatch: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
interface WebSpeechRecognitionConstructor {
  new (): WebSpeechRecognition;
}

import { useCallback, useEffect, useRef, useState } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

/** Distinct states so the UI can give precise feedback for each. */
export type VoiceState = "idle" | "listening" | "nomatch" | "error";

export interface UseVoiceInputOptions {
  /** Called for each final AND interim transcript.
   *  `isFinal = true` means the engine has committed to this result. */
  onTranscript: (text: string, isFinal: boolean) => void;
  /** BCP-47 language tag. Defaults to "en-US". */
  lang?: string;
}

export interface UseVoiceInputReturn {
  state: VoiceState;
  /** Live partial text still being processed by the SR engine. */
  interimTranscript: string;
  /** False on Firefox/Safari without the prefix, or on http:// origins. */
  isSupported: boolean;
  start: () => void;
  stop: () => void;
  toggle: () => void;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useVoiceInput({
  onTranscript,
  lang = "en-US",
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [state, setState] = useState<VoiceState>("idle");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isSupported, setIsSupported] = useState(false);

  // Keep recognition instance in a ref; never re-allocate it on re-renders
  const recognitionRef = useRef<WebSpeechRecognition | null>(null);
  // Stable ref to the latest callback so the event handlers never go stale
  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => { onTranscriptRef.current = onTranscript; }, [onTranscript]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const SpeechRecognitionAPI: WebSpeechRecognitionConstructor | undefined =
      (window as Window & { SpeechRecognition?: WebSpeechRecognitionConstructor; webkitSpeechRecognition?: WebSpeechRecognitionConstructor }).SpeechRecognition ??
      (window as Window & { webkitSpeechRecognition?: WebSpeechRecognitionConstructor }).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) return; // Firefox without flag, or non-browser env

    const rec = new SpeechRecognitionAPI();
    rec.continuous = true;        // keep mic open between pauses
    rec.interimResults = true;    // stream partial results for low-latency UX
    rec.lang = lang;

    rec.onresult = (event: SpeechRecognitionEventLocal) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          onTranscriptRef.current(result[0].transcript.trim(), true);
          setInterimTranscript("");
        } else {
          interim += result[0].transcript;
        }
      }
      if (interim) setInterimTranscript(interim);
    };

    rec.onerror = (event: SpeechRecognitionErrorEventLocal) => {
      // "no-speech" is informational (user was quiet), not a true error
      const nextState: VoiceState =
        event.error === "no-speech" ? "nomatch" : "error";
      console.warn("[Voice] SpeechRecognition error:", event.error);
      setState(nextState);
      setInterimTranscript("");
    };

    rec.onnomatch = () => {
      setState("nomatch");
      setInterimTranscript("");
    };

    rec.onend = () => {
      // Engine auto-stops after silence — reset to idle
      setState("idle");
      setInterimTranscript("");
    };

    recognitionRef.current = rec;
    // Defer to a new task — avoids synchronous setState-in-effect (same pattern as existing VoiceInput.tsx)
    setTimeout(() => setIsSupported(true), 0);

    return () => {
      try { rec.abort(); } catch { /* already stopped */ }
    };
  }, [lang]); // lang change ⇒ re-create with new locale

  const start = useCallback(() => {
    if (!recognitionRef.current || state === "listening") return;
    try {
      recognitionRef.current.start();
      setState("listening");
    } catch {
      // "already started" can throw — harmless
    }
  }, [state]);

  const stop = useCallback(() => {
    if (!recognitionRef.current) return;
    try { recognitionRef.current.stop(); } catch { /* already stopped */ }
    setState("idle");
    setInterimTranscript("");
  }, []);

  const toggle = useCallback(() => {
    if (state === "listening") stop();
    else start();
  }, [state, start, stop]);

  return { state, interimTranscript, isSupported, start, stop, toggle };
}
