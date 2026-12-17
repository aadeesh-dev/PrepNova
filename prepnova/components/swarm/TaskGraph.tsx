"use client";

import type { OrchestratorPlan } from "@/lib/ai/swarm/types";

interface TaskGraphProps {
  plan: OrchestratorPlan | null;
  completedSteps: Set<number>;
  runningSteps: Set<number>;
}

const AGENT_EMOJI: Record<string, string> = {
  researcher: "🔍",
  analyst: "📊",
  writer: "✍️",
  reviewer: "🔎",
  orchestrator: "🧠",
};

/**
 * A lightweight SVG-free visual dependency graph.
 * Shows step nodes with status coloring and dependency arrows.
 * Chosen over D3/react-flow to keep the bundle small.
 */
export function TaskGraph({ plan, completedSteps, runningSteps }: TaskGraphProps) {
  if (!plan || plan.steps.length === 0) {
    return (
      <div className="flex items-center justify-center h-20 text-xs text-gray-400 dark:text-gray-500">
        Generating plan...
      </div>
    );
  }

  const steps = [...plan.steps].sort((a, b) => a.stepOrder - b.stepOrder);

  return (
    <div className="overflow-x-auto py-2">
      <div className="flex items-center gap-0 min-w-max px-2">
        {steps.map((step, idx) => {
          const isCompleted = completedSteps.has(step.stepOrder);
          const isRunning = runningSteps.has(step.stepOrder);

          return (
            <div key={step.stepOrder} className="flex items-center">
              {/* Node */}
              <div
                className={`flex flex-col items-center gap-1 transition-all duration-500 ${
                  isRunning ? "scale-110" : "scale-100"
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-xl
                    border-2 transition-all duration-300 shadow-sm
                    ${
                      isCompleted
                        ? "bg-green-50 dark:bg-green-900/30 border-green-400 dark:border-green-600"
                        : isRunning
                        ? "bg-blue-50 dark:bg-blue-900/30 border-blue-500 dark:border-blue-400 shadow-blue-200 dark:shadow-blue-900 shadow-md"
                        : "bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"
                    }`}
                >
                  {isCompleted ? (
                    <span className="text-green-600 dark:text-green-400 text-base font-bold">✓</span>
                  ) : (
                    <span className={isRunning ? "animate-bounce" : "opacity-60"}>
                      {AGENT_EMOJI[step.agentType] ?? "🤖"}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] font-medium capitalize max-w-[56px] text-center leading-tight
                    ${
                      isCompleted
                        ? "text-green-700 dark:text-green-400"
                        : isRunning
                        ? "text-blue-700 dark:text-blue-300"
                        : "text-gray-500 dark:text-gray-400"
                    }`}
                >
                  {step.agentType}
                </span>
                {isRunning && (
                  <span className="text-[9px] text-blue-600 dark:text-blue-400 animate-pulse">
                    working...
                  </span>
                )}
              </div>

              {/* Arrow connector (not after last node) */}
              {idx < steps.length - 1 && (
                <div className="flex items-center px-1">
                  <div
                    className={`h-px w-8 transition-all duration-500 ${
                      isCompleted
                        ? "bg-green-400 dark:bg-green-600"
                        : "bg-gray-200 dark:bg-gray-600"
                    }`}
                  />
                  <svg
                    className={`w-3 h-3 -ml-0.5 transition-colors duration-500 ${
                      isCompleted
                        ? "text-green-400 dark:text-green-600"
                        : "text-gray-300 dark:text-gray-600"
                    }`}
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6-6-6z" />
                  </svg>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
