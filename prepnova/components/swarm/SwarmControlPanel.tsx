"use client";

import { useState, useRef } from "react";

interface SwarmControlPanelProps {
  swarmTaskId: string;
  status: "pending" | "running" | "paused" | "completed" | "failed";
  completedSteps: number;
  totalSteps: number;
  onStatusChange: (newStatus: string) => void;
}

export function SwarmControlPanel({
  swarmTaskId,
  status,
  completedSteps,
  totalSteps,
  onStatusChange,
}: SwarmControlPanelProps) {
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aborting, setAborting] = useState(false);
  const [aborted, setAborted] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const progress = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0;
  const isActive = status === "running" || status === "paused" || status === "pending";
  const isRunning = status === "running";
  const isPaused = status === "paused";

  const handlePause = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/swarm/${swarmTaskId}/pause`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Paused by user to provide feedback" }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to pause");
      }
      onStatusChange("paused");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to pause");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFeedbackSubmit = async () => {
    if (!feedbackText.trim()) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/swarm/${swarmTaskId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: feedbackText.trim() }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to submit feedback");
      }
      setFeedbackText("");
      onStatusChange("running");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit feedback");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAbort = async () => {
    if (!confirm("⚠️ Abort the entire swarm? This will immediately halt all agents.")) return;
    setAborting(true);
    try {
      // Mark as failed via the pause endpoint with abort reason
      await fetch(`/api/swarm/${swarmTaskId}/pause`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "__ABORT__" }),
      });
      setAborted(true);
      onStatusChange("failed");
    } catch {
      // Best-effort abort — even on error, update local state
      setAborted(true);
      onStatusChange("failed");
    } finally {
      setAborting(false);
    }
  };

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 space-y-4">
      {/* Progress bar */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
            Progress
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {completedSteps} / {totalSteps} steps
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{
              width: `${progress}%`,
              background:
                status === "completed"
                  ? "linear-gradient(to right, #10b981, #059669)"
                  : status === "failed"
                  ? "linear-gradient(to right, #f87171, #ef4444)"
                  : "linear-gradient(to right, #3b82f6, #6366f1)",
            }}
          />
        </div>
      </div>

      {/* Status badge + controls */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Status badge */}
        <div
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
            status === "running"
              ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
              : status === "paused"
              ? "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
              : status === "completed"
              ? "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400"
              : status === "failed"
              ? "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400"
              : "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
          }`}
        >
          {status === "running" && (
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
          )}
          {status === "paused" && <span>⏸</span>}
          {status === "completed" && <span>✓</span>}
          {status === "failed" && <span>✗</span>}
          {status === "pending" && (
            <div className="w-2 h-2 rounded-full bg-gray-400 animate-pulse" />
          )}
          {{
            running: "Running",
            paused: "Paused — awaiting your feedback",
            completed: "Completed",
            failed: "Failed",
            pending: "Starting...",
          }[status]}
        </div>

        {/* Pause button — only when running */}
        {isRunning && (
          <button
            onClick={handlePause}
            disabled={isSubmitting}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                       border border-amber-300 dark:border-amber-700
                       text-amber-700 dark:text-amber-300
                       bg-amber-50 dark:bg-amber-900/20
                       hover:bg-amber-100 dark:hover:bg-amber-900/40
                       disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
            {isSubmitting ? "Pausing..." : "Pause & Give Feedback"}
          </button>
        )}

        {/* ── ABORT panic button ── */}
        {isActive && !aborted && (
          <button
            onClick={handleAbort}
            disabled={aborting}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold
                       border border-red-400 dark:border-red-700
                       text-red-700 dark:text-red-400
                       bg-red-50 dark:bg-red-900/20
                       hover:bg-red-100 dark:hover:bg-red-900/40
                       disabled:opacity-50 transition-all hover:shadow-md"
            title="Immediately kill all agents and reset to clean state"
          >
            {aborting ? (
              <><div className="w-3 h-3 border border-red-400 border-t-red-700 rounded-full animate-spin" /> Aborting…</>
            ) : (
              <><span>🛑</span> Abort Swarm</>
            )}
          </button>
        )}
      </div>

      {/* Feedback section — only when paused */}
      {isPaused && (
        <div className="space-y-2 pt-1 border-t border-amber-200 dark:border-amber-800">
          <label className="text-xs font-medium text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
            <span>💬</span>
            Guide the agents — your feedback will be injected into the next step
          </label>
          <textarea
            ref={textareaRef}
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder='e.g., "Focus only on React 19 patterns, ignore older versions" or "Make the writing more concise"'
            rows={3}
            className="w-full text-sm px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600
                       bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100
                       placeholder:text-gray-400 dark:placeholder:text-gray-500
                       focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                       resize-none transition-colors"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                handleFeedbackSubmit();
              }
            }}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400 dark:text-gray-500">
              ⌘↩ to submit
            </span>
            <button
              onClick={handleFeedbackSubmit}
              disabled={isSubmitting || !feedbackText.trim()}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold
                         bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600
                         text-white disabled:opacity-50 disabled:cursor-not-allowed
                         transition-colors"
            >
              {isSubmitting ? "Submitting..." : "Resume with Feedback ▶"}
            </button>
          </div>
        </div>
      )}

      {/* Error display */}
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
          {error}
        </p>
      )}

      {/* Completion message */}
      {status === "completed" && (
        <p className="text-xs text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-2 rounded-lg">
          ✅ All agents completed. Scroll down to see the final result.
        </p>
      )}
    </div>
  );
}
