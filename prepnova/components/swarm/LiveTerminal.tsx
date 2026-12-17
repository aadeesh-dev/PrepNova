"use client";

import { useState, useRef, useEffect } from "react";

export interface TerminalLine {
  ts: number;
  agent: string;
  level: "info" | "tool" | "warn" | "result";
  text: string;
}

interface LiveTerminalProps {
  lines: TerminalLine[];
}

const LEVEL_COLOR: Record<TerminalLine["level"], string> = {
  info:   "text-blue-400",
  tool:   "text-yellow-300",
  warn:   "text-amber-400",
  result: "text-green-400",
};

const LEVEL_PREFIX: Record<TerminalLine["level"], string> = {
  info:   "→",
  tool:   "⚙",
  warn:   "⚠",
  result: "✓",
};

export function LiveTerminal({ lines }: LiveTerminalProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  // Auto-scroll unless the user manually scrolls up
  useEffect(() => {
    if (!paused) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines, paused]);

  // ISO-based timestamp — locale-independent, no SSR mismatch
  const fmt = (ts: number) => new Date(ts).toISOString().slice(11, 19); // "HH:MM:SS"

  return (
    <div className="rounded-xl overflow-hidden border border-gray-700/80 shadow-2xl">
      {/* Title bar */}
      <div className="flex items-center gap-2 px-4 py-2.5 bg-gray-900 border-b border-gray-700/60">
        <div className="flex gap-1.5">
          <div className="w-3 h-3 rounded-full bg-red-500/80" />
          <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
          <div className="w-3 h-3 rounded-full bg-green-500/80" />
        </div>
        <span className="ml-2 text-xs font-mono text-gray-400 flex-1">swarm — live execution feed</span>
        <button
          onClick={() => setPaused((p) => !p)}
          className={`text-[10px] px-2 py-0.5 rounded font-mono transition-colors ${
            paused
              ? "bg-amber-500/20 text-amber-300 border border-amber-600/40"
              : "bg-gray-800 text-gray-400 border border-gray-700 hover:text-gray-200"
          }`}
        >
          {paused ? "▶ resume scroll" : "⏸ pause scroll"}
        </button>
      </div>

      {/* Terminal body */}
      <div
        className="min-h-[60px] max-h-60 overflow-y-auto px-3 py-2 bg-gray-950 font-mono text-[11px] space-y-[1px]"
        onWheel={() => setPaused(true)}
      >
        {lines.length === 0 ? (
          <p className="text-gray-600 italic py-1">Waiting for swarm to start…</p>
        ) : (
          lines.map((line, i) => (
            <div key={i} className="flex gap-2 leading-[1.5]">
              <span className="text-gray-600 shrink-0 w-[58px]" suppressHydrationWarning>{fmt(line.ts)}</span>
              <span className={`shrink-0 w-3 ${LEVEL_COLOR[line.level]}`}>{LEVEL_PREFIX[line.level]}</span>
              <span className="text-purple-400 shrink-0 max-w-[80px] truncate">[{line.agent.slice(0,10)}]</span>
              <span className="text-gray-300 break-words min-w-0">{line.text}</span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
