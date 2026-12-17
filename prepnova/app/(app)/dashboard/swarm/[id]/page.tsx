import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { getSwarmTask } from "@/lib/ai/swarm/db-persistence";
import { SwarmTaskClient } from "./SwarmTaskClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const task = await getSwarmTask(id).catch(() => null);
  return {
    title: task
      ? `${task.goal.substring(0, 40)}... | Swarm`
      : "Swarm Task | HackBoiler",
  };
}

async function SwarmTaskContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;
  const task = await getSwarmTask(id).catch(() => null);

  if (!task || task.userId !== session.user.id) notFound();


  return (
    <div className="space-y-4 w-full">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <Link
          href="/dashboard/swarm"
          className="hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
        >
          🐝 Swarm
        </Link>
        <span>/</span>
        <span className="text-gray-700 dark:text-gray-300 truncate max-w-xs">
          {task.goal.substring(0, 50)}{task.goal.length > 50 ? "..." : ""}
        </span>
      </div>

      {/* Live task view */}
      <SwarmTaskClient
        swarmTaskId={task.id}
        initialGoal={task.goal}
        initialStatus={task.status}
        initialSteps={task.steps.map((s) => ({
          ...s,
          taskDescription: s.inputContext ?? s.agentType,
        }))}
        initialPlan={(task.plan as import("@/lib/ai/swarm/types").OrchestratorPlan) ?? null}
        initialResult={task.finalResult ?? null}
      />
    </div>
  );
}

export default function SwarmTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-5 w-48 rounded bg-gray-200 dark:bg-gray-800" />
          <div className="h-96 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <SwarmTaskContent params={params} />
    </Suspense>
  );
}
