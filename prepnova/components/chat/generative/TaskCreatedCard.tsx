"use client";

import Link from "next/link";
import { Calendar, CheckCircle2, ArrowRight } from "lucide-react";

export interface GenerativeTask {
  title: string;
  date: string;
  priority?: string;
  description?: string;
}

interface TaskCreatedCardProps {
  task: GenerativeTask;
}

export function TaskCreatedCard({ task }: TaskCreatedCardProps) {
  const priorityColor =
    task.priority === "High"
      ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50"
      : task.priority === "Medium"
      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50"
      : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/50";

  return (
    <div className="my-2 rounded-2xl border border-purple-200 dark:border-purple-900/60 bg-gradient-to-br from-purple-50/80 to-indigo-50/80 dark:from-purple-950/30 dark:to-indigo-950/30 p-4 max-w-sm shadow-sm">
      <div className="flex items-start gap-3 mb-2">
        <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex-shrink-0">
          <Calendar className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
              Task Created
            </span>
            <CheckCircle2 className="h-3 w-3 text-green-500" />
          </div>
          <h4 className="text-sm font-bold text-foreground leading-snug truncate">
            {task.title}
          </h4>
        </div>
      </div>

      {task.description && (
        <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
          {task.description}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-purple-200/50 dark:border-purple-800/40 text-xs">
        <span className="text-muted-foreground">🗓 {task.date}</span>
        {task.priority && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${priorityColor}`}
          >
            {task.priority}
          </span>
        )}
      </div>

      <Link
        href="/dashboard/scheduler"
        className="mt-3 flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-xs font-semibold text-white transition-all shadow-sm hover:opacity-90 active:scale-95"
        style={{ background: "linear-gradient(to right, #7c3aed, #4f46e5)" }}
      >
        <span>Open Scheduler</span>
        <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
}
