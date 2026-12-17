"use client";

import { useEffect, useState, startTransition } from "react";


// ── Typewriter streaming result ───────────────────────────────────────────────

interface TypewriterTextProps {
  text: string;
  speed?: number; // ms per character
}

export function TypewriterText({ text, speed = 8 }: TypewriterTextProps) {
  const [displayed, setDisplayed] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!text) return;
    startTransition(() => {
      setDisplayed("");
      setDone(false);
    });
    let i = 0;
    // Batch characters for performance (every 16ms paint ~2 chars at speed=8)
    const interval = setInterval(() => {
      const charsPerTick = Math.max(1, Math.round(16 / speed));
      i = Math.min(i + charsPerTick, text.length);
      setDisplayed(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(interval);
        setDone(true);
      }
    }, 16);
    return () => clearInterval(interval);
  }, [text, speed]);

  return (
    <span>
      {displayed}
      {!done && (
        <span className="inline-block w-0.5 h-4 bg-current ml-0.5 animate-pulse align-middle" />
      )}
    </span>
  );
}

// ── Debate / self-correction UI ───────────────────────────────────────────────

export interface DebateMessage {
  id: string;
  agent: string;        // e.g. "Researcher", "Critic"
  emoji: string;
  text: string;
  type: "propose" | "reject" | "correct" | "approve";
  ts: number;
}

interface DebateUIProps {
  messages: DebateMessage[];
}

const TYPE_STYLES: Record<DebateMessage["type"], { bubble: string; badge: string; label: string }> = {
  propose: {
    bubble: "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800",
    badge:  "bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300",
    label:  "Proposing",
  },
  reject: {
    bubble: "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800",
    badge:  "bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300",
    label:  "Rejecting",
  },
  correct: {
    bubble: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800",
    badge:  "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300",
    label:  "Correcting",
  },
  approve: {
    bubble: "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800",
    badge:  "bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300",
    label:  "Approved ✓",
  },
};

export function DebateUI({ messages }: DebateUIProps) {
  if (messages.length === 0) return null;

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 space-y-3">
      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide flex items-center gap-1.5">
        <span>⚡</span> Agent Debate
      </p>
      <div className="space-y-2">
        {messages.map((msg) => {
          const s = TYPE_STYLES[msg.type];
          return (
            <div
              key={msg.id}
              className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 transition-all duration-300 ${s.bubble}`}
            >
              <span className="text-xl flex-shrink-0 mt-0.5">{msg.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">{msg.agent}</span>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${s.badge}`}>
                    {s.label}
                  </span>
                </div>
                <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">{msg.text}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
