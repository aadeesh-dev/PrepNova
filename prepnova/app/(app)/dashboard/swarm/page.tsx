import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getSwarmTasksByUser } from "@/lib/ai/swarm/db-persistence";
import SwarmStartForm from "./SwarmStartForm";

export const metadata = {
  title: "AI Study Swarm | PrepNova",
  description: "Launch parallel AI study agents to explain concepts, build quizzes, and create revision plans.",
};

const STATUS_COLORS = {
  pending: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
  running: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  paused: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  completed: "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  failed: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400",
} as const;

const STATUS_ICONS = {
  pending: "⏳",
  running: "🔄",
  paused: "⏸️",
  completed: "✅",
  failed: "❌",
} as const;

async function SwarmContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // Wrap in try/catch — if the DB migration hasn't been applied yet,
  // render an empty list instead of crashing to the error boundary.
  const tasks = await getSwarmTasksByUser(session.user.id).catch(() => []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            🐝 AI Study Swarm
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            One topic → 4 specialized AI study agents (Concept Explorer, Practice Analyst, Study Guide Writer &amp; Exam Coach) working in parallel, online or offline with Ollama.
          </p>
        </div>
      </div>

      {/* New Swarm form */}
      <SwarmStartForm />

      {/* Past tasks */}
      {tasks.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wide">
            Your Swarm Runs
          </h2>
          <div className="space-y-3">
            {tasks.map((task) => {
              const statusKey = (task.status || "pending") as keyof typeof STATUS_COLORS;
              const completedSteps = task.steps.filter(
                (s) => s.status === "completed"
              ).length;
              const totalSteps = task.steps.length;

              return (
                <Link
                  key={task.id}
                  href={`/dashboard/swarm/${task.id}`}
                  className="block rounded-xl border border-gray-200 dark:border-gray-700
                             bg-white dark:bg-gray-800 p-4 hover:shadow-md hover:border-blue-300
                             dark:hover:border-blue-600 transition-all duration-200 group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100 line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {task.goal}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[statusKey] ?? STATUS_COLORS.pending}`}
                        >
                          {STATUS_ICONS[statusKey]} {task.status}
                        </span>
                        {totalSteps > 0 && (
                          <span className="text-xs text-gray-400 dark:text-gray-500">
                            {completedSteps}/{totalSteps} steps
                          </span>
                        )}
                        <span className="text-xs text-gray-400 dark:text-gray-500">
                          {new Date(task.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </div>
                    <svg
                      className="w-4 h-4 text-gray-400 dark:text-gray-500 group-hover:text-blue-500 shrink-0 mt-0.5 transition-colors"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>

                  {/* Mini progress bar */}
                  {totalSteps > 0 && (
                    <div className="mt-2 w-full h-1 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${(completedSteps / totalSteps) * 100}%`,
                          backgroundColor:
                            statusKey === "completed"
                              ? "#10b981"
                              : statusKey === "failed"
                              ? "#ef4444"
                              : "#3b82f6",
                        }}
                      />
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {tasks.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-5xl mb-4">🐝</div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
            No swarm runs yet
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-xs">
            Enter a complex goal above and watch a team of AI agents tackle it together.
          </p>
        </div>
      )}
    </div>
  );
}

export default function SwarmPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-9 w-48 rounded-xl bg-gray-200 dark:bg-gray-800" />
          <div className="h-64 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <SwarmContent />
    </Suspense>
  );
}
