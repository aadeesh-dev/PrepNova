"use client";

import { useState, useCallback } from "react";
import type { SwarmEvent } from "@/lib/ai/swarm/types";
import { AGENT_CONFIGS } from "@/lib/ai/swarm/types";
import type { AgentType } from "@/lib/ai/swarm/types";

interface AgentLiveCardProps {
  stepId: string;
  agentType: Exclude<AgentType, "orchestrator">;
  taskDescription: string;
  status: "queued" | "running" | "completed" | "failed";
  outputPreview?: string;
  fullOutput?: string;
  provider?: "gemini" | "ollama";
  durationMs?: number;
  errorMessage?: string;
  /** Latest SSE event for this step — triggers re-render */
  latestEvent?: SwarmEvent | null;
}

const STATUS_STYLES = {
  queued:    "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 opacity-60",
  running:   "bg-white dark:bg-gray-800 border-blue-300 dark:border-blue-600",
  completed: "bg-white dark:bg-gray-800 border-green-300 dark:border-green-700",
  failed:    "bg-white dark:bg-gray-800 border-red-300 dark:border-red-700",
};

const STATUS_BADGES = {
  queued:    { label: "Queued",      className: "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400" },
  running:   { label: "Thinking...", className: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 animate-pulse" },
  completed: { label: "Done ✓",      className: "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  failed:    { label: "Failed ✗",    className: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
};

const PROVIDER_BADGES = {
  gemini: { label: "Gemini ⚡", className: "bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300" },
  ollama: { label: "Ollama 🏠", className: "bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-300" },
};

// Tool-call labels that indicate live external data fetching
const TOOL_LABELS = ["Nominatim", "fetch", "search", "geocod", "api", "database", "query"];

export function AgentLiveCard({
  agentType,
  taskDescription,
  status,
  outputPreview,
  fullOutput,
  provider,
  durationMs,
  errorMessage,
}: AgentLiveCardProps) {
  const [expanded, setExpanded] = useState(false);
  const config = AGENT_CONFIGS[agentType];

  // Detect if this agent is doing a live tool call (show network indicator)
  const isLiveTool = status === "running" && TOOL_LABELS.some((t) =>
    taskDescription.toLowerCase().includes(t)
  );

  return (
    <div className={`rounded-xl border p-4 transition-all duration-300 ${STATUS_STYLES[status]} ${status === "running" ? "shadow-lg shadow-blue-100 dark:shadow-blue-900/20" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        {/* Avatar with pulsing glow ring when running */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-shrink-0">
            {status === "running" && (
              <>
                {/* Outer glow ring */}
                <div className="absolute inset-0 -m-1 rounded-full bg-blue-400/30 animate-ping" />
                {/* Inner solid ring */}
                <div className="absolute inset-0 -m-0.5 rounded-full ring-2 ring-blue-500 dark:ring-blue-400" />
              </>
            )}
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl relative z-10 ${
              status === "running"   ? "bg-blue-50 dark:bg-blue-900/40"
              : status === "completed" ? "bg-green-50 dark:bg-green-900/30"
              : status === "failed"    ? "bg-red-50 dark:bg-red-900/30"
              : "bg-gray-100 dark:bg-gray-800"
            }`}>
              {status === "completed" ? (
                <span className="text-green-600 dark:text-green-400 text-base font-bold">✓</span>
              ) : status === "failed" ? (
                <span className="text-red-600 dark:text-red-400 text-base font-bold">✗</span>
              ) : (
                <span className={status === "running" ? "animate-bounce" : "opacity-60"}>
                  {config.emoji}
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">{config.label}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGES[status].className}`}>
                {STATUS_BADGES[status].label}
              </span>
              {provider && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PROVIDER_BADGES[provider].className}`}>
                  {PROVIDER_BADGES[provider].label}
                </span>
              )}
              {/* External tool / network indicator */}
              {isLiveTool && (
                <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
                  Live Fetch
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">{taskDescription}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {durationMs && status === "completed" && (
            <span className="text-xs text-gray-400 dark:text-gray-500">{(durationMs / 1000).toFixed(1)}s</span>
          )}
          {status === "running" && (
            <div className="w-4 h-4 rounded-full border-2 border-blue-300 border-t-blue-600 animate-spin" />
          )}
        </div>
      </div>

      {/* Per-agent progress bar — shows as animated if running, full if done */}
      <div className="mt-3 h-1 w-full rounded-full overflow-hidden bg-gray-100 dark:bg-gray-700">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{
            width: status === "completed" ? "100%" : status === "running" ? "60%" : status === "failed" ? "100%" : "0%",
            background:
              status === "completed" ? "linear-gradient(to right,#10b981,#059669)"
              : status === "failed"  ? "linear-gradient(to right,#f87171,#ef4444)"
              : "linear-gradient(to right,#3b82f6,#6366f1)",
            animation: status === "running" ? "progressPulse 1.8s ease-in-out infinite" : undefined,
          }}
        />
      </div>
      <style>{`
        @keyframes progressPulse {
          0%,100% { width: 45%; opacity: 0.8; }
          50%      { width: 72%; opacity: 1; }
        }
      `}</style>

      {/* Output preview */}
      {(outputPreview || errorMessage) && (
        <div className="mt-3">
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 flex items-center gap-1 transition-colors"
          >
            <svg className={`w-3 h-3 transition-transform ${expanded ? "rotate-90" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            {expanded ? "Collapse" : "Show output"}
          </button>

          {expanded && (
            <div className="mt-2 p-3 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 max-h-48 overflow-y-auto">
              {errorMessage ? (
                <p className="text-xs text-red-600 dark:text-red-400 font-mono">{errorMessage}</p>
              ) : (
                <p className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-mono leading-relaxed">
                  {fullOutput || outputPreview}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Thinking dots animation ───────────────────────────────────────────────────

export function ThinkingDots() {
  return (
    <span className="inline-flex gap-0.5 ml-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-blue-500"
          style={{ animation: "bounce 1.2s infinite", animationDelay: `${i * 0.2}s` }}
        />
      ))}
      <style>{`@keyframes bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-4px)}}`}</style>
    </span>
  );
}

// ── Live step tracker hook ────────────────────────────────────────────────────

export interface StepState {
  stepId: string;
  agentType: Exclude<AgentType, "orchestrator">;
  taskDescription: string;
  status: "queued" | "running" | "completed" | "failed";
  outputPreview?: string;
  fullOutput?: string;
  provider?: "gemini" | "ollama";
  durationMs?: number;
  errorMessage?: string;
}

export function useSwarmSteps(initialSteps: StepState[] = []) {
  const [steps, setSteps] = useState<StepState[]>(initialSteps);

  const processEvent = useCallback((event: SwarmEvent) => {
    setSteps((prev) => {
      const next = [...prev];

      if (event.event === "step_started") {
        const existing = next.find((s) => s.stepId === event.stepId);
        if (existing) {
          existing.status = "running";
          existing.provider = event.provider;
        } else {
          next.push({
            stepId: event.stepId,
            agentType: event.agentType as Exclude<AgentType, "orchestrator">,
            taskDescription: event.taskDescription,
            status: "running",
            provider: event.provider,
          });
        }
      } else if (event.event === "step_complete") {
        const step = next.find((s) => s.stepId === event.stepId);
        if (step) {
          step.status = "completed";
          step.outputPreview = event.outputPreview;
          step.provider = event.provider;
          step.durationMs = event.durationMs;
        }
      } else if (event.event === "step_failed") {
        const step = next.find((s) => s.stepId === event.stepId);
        if (step) {
          step.status = "failed";
          step.errorMessage = event.errorMessage;
        }
      }

      return next;
    });
  }, []);

  return { steps, processEvent };
}
