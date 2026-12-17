"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { AgentLiveCard, useSwarmSteps } from "@/components/swarm/AgentLiveCard";
import { SwarmControlPanel } from "@/components/swarm/SwarmControlPanel";
import { TaskGraph } from "@/components/swarm/TaskGraph";
import { LiveTerminal } from "@/components/swarm/LiveTerminal";
import { DebateUI } from "@/components/swarm/SwarmExtras";
import { TripCard, SchedulerCard, parseAllCards } from "@/components/chat/TripCard";
import { RichMarkdown } from "@/components/shared/RichMarkdown";
import type { TerminalLine } from "@/components/swarm/LiveTerminal";
import type { DebateMessage } from "@/components/swarm/SwarmExtras";
import type { SwarmEvent, OrchestratorPlan } from "@/lib/ai/swarm/types";
import type { AgentType } from "@/lib/ai/swarm/types";
import { AGENT_CONFIGS } from "@/lib/ai/swarm/types";

interface SwarmTaskClientProps {
  swarmTaskId: string;
  initialGoal: string;
  initialStatus: string;
  initialSteps: Array<{
    id: string;
    agentType: string;
    status: string;
    stepOrder: number;
    taskDescription: string | null;
    output: string | null;
    provider: string | null;
    durationMs: number | null;
    errorMessage: string | null;
  }>;
  initialPlan: OrchestratorPlan | null;
  initialResult: string | null;
}


// ── Generative result renderer ────────────────────────────────────────────────
function GenerativeResult({ text, tripCards, schedulerEvents }: {
  text: string;
  tripCards: Array<{ tripId: string; name: string; stops: string[]; km: number }>;
  schedulerEvents: Array<{ title: string; date: string; priority: string }>;
}) {
  const { text: cleanText, tripCards: embedded, schedulerCards: embeddedSched } = parseAllCards(text);
  const allTrips = [...embedded, ...tripCards.filter(tc => !embedded.find(ec => ec.tripId === tc.tripId))];
  const allSched = [...embeddedSched, ...schedulerEvents.filter(ev => !embeddedSched.find(es => es.title === ev.title))];

  return (
    <div className="space-y-4">
      {/* Rich markdown — tables, charts, code blocks etc */}
      <RichMarkdown content={cleanText} />

      {/* Trip route cards */}
      {allTrips.length > 0 && (
        <div>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">🗺️ Routes Saved</p>
          <div className="flex flex-wrap gap-3">
            {allTrips.map((card) => <TripCard key={card.tripId} {...card} />)}
          </div>
        </div>
      )}

      {/* Scheduler event cards */}
      {allSched.length > 0 && (
        <div>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">📅 Events Scheduled</p>
          <div className="flex flex-wrap gap-3">
            {allSched.map((ev, i) => <SchedulerCard key={i} title={ev.title} date={ev.date} priority={ev.priority} />)}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function eventToTerminalLine(event: SwarmEvent): TerminalLine | null {
  const ts = Date.now();
  type NonOrcAgent = Exclude<AgentType, "orchestrator">;
  const safeType = (t: string): NonOrcAgent | null =>
    t in AGENT_CONFIGS ? (t as NonOrcAgent) : null;
  if (event.event === "step_started") {
    const label = safeType(event.agentType) ? AGENT_CONFIGS[safeType(event.agentType)!].label : event.agentType;
    return { ts, agent: label, level: "info", text: `Started → ${event.taskDescription}` };
  }
  if (event.event === "step_complete") {
    const label = safeType(event.agentType) ? AGENT_CONFIGS[safeType(event.agentType)!].label : event.agentType;
    return { ts, agent: label, level: "result", text: `Done in ${((event.durationMs ?? 0) / 1000).toFixed(1)}s — ${event.outputPreview?.slice(0, 80) ?? ""}` };
  }
  if (event.event === "step_failed") {
    const label = safeType(event.agentType) ? AGENT_CONFIGS[safeType(event.agentType)!].label : event.agentType;
    return { ts, agent: label, level: "warn", text: `Failed: ${event.errorMessage ?? "unknown"}` };
  }
  return null;
}

function maybeDebateMessage(event: SwarmEvent, steps: { agentType: string; status: string }[]): DebateMessage | null {
  type NonOrcAgent = Exclude<AgentType, "orchestrator">;
  const safeType = (t: string): NonOrcAgent | null =>
    t in AGENT_CONFIGS ? (t as NonOrcAgent) : null;
  if (event.event === "step_failed") {
    const type = safeType(event.agentType);
    const cfg = type ? AGENT_CONFIGS[type] : null;
    return { id: `${event.stepId}-fail`, agent: cfg?.label ?? event.agentType, emoji: cfg?.emoji ?? "🤖", text: event.errorMessage ?? "Encountered an issue.", type: "reject", ts: Date.now() };
  }
  if (event.event === "step_complete" && steps.some((s) => s.agentType === "reviewer" && s.status === "completed")) {
    const type = safeType(event.agentType);
    const cfg = type ? AGENT_CONFIGS[type] : null;
    return { id: `${event.stepId}-approve`, agent: "Reviewer", emoji: AGENT_CONFIGS.reviewer?.emoji ?? "🔎", text: `Output from ${cfg?.label ?? event.agentType} accepted.`, type: "approve", ts: Date.now() };
  }
  return null;
}

// ── Main Component ────────────────────────────────────────────────────────────
export function SwarmTaskClient({
  swarmTaskId,
  initialGoal,
  initialStatus,
  initialSteps,
  initialPlan,
  initialResult,
}: SwarmTaskClientProps) {
  const [status, setStatus] = useState(initialStatus);
  const [plan, setPlan] = useState<OrchestratorPlan | null>(initialPlan);
  const [rawResult, setRawResult] = useState<string | null>(initialResult);
  const [processedResult, setProcessedResult] = useState<string | null>(null);
  const [tripCards, setTripCards] = useState<Array<{ tripId: string; name: string; stops: string[]; km: number }>>([]);
  const [schedulerEvents, setSchedulerEvents] = useState<Array<{ title: string; date: string; priority: string }>>([]);
  const [actionsProcessed, setActionsProcessed] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [terminalLines, setTerminalLines] = useState<TerminalLine[]>([]);
  const [debateMessages, setDebateMessages] = useState<DebateMessage[]>([]);

  const addTerminalLine = useCallback((line: TerminalLine) =>
    setTerminalLines((prev) => [...prev.slice(-200), line]), []);

  const mappedInitialSteps = initialSteps.map((s) => ({
    stepId: s.id,
    agentType: s.agentType as Exclude<AgentType, "orchestrator">,
    taskDescription: s.taskDescription ?? s.agentType,
    status: s.status as "queued" | "running" | "completed" | "failed",
    outputPreview: s.output?.substring(0, 200),
    fullOutput: s.output ?? undefined,
    provider: (s.provider as "gemini" | "ollama") ?? undefined,
    durationMs: s.durationMs ?? undefined,
    errorMessage: s.errorMessage ?? undefined,
  }));

  const { steps, processEvent } = useSwarmSteps(mappedInitialSteps);

  const completedSteps = steps.filter((s) => s.status === "completed").length;
  const totalSteps = steps.length;
  const completedOrders = new Set(
    steps.filter((s) => s.status === "completed")
      .map((s) => plan?.steps.find((p) => p.agentType === s.agentType)?.stepOrder ?? -1)
      .filter((o) => o >= 0)
  );
  const runningOrders = new Set(
    steps.filter((s) => s.status === "running")
      .map((s) => plan?.steps.find((p) => p.agentType === s.agentType)?.stepOrder ?? -1)
      .filter((o) => o >= 0)
  );

  const statusRef = useRef(initialStatus);

  // ── Reconstruct terminal history on mount ────────────────────────────────
  useEffect(() => {
    const now = Date.now();
    const lines: TerminalLine[] = [
      { ts: now - 60_000, agent: "Orchestrator", level: "info", text: "Swarm initialised — awaiting plan…" },
    ];
    if (initialStatus === "completed" || initialStatus === "failed") {
      type NonOrcAgent = Exclude<AgentType, "orchestrator">;
      const safeType = (t: string): NonOrcAgent | null => t in AGENT_CONFIGS ? (t as NonOrcAgent) : null;
      let cursor = now - 2000;
      const sorted = [...initialSteps].sort((a, b) => a.stepOrder - b.stepOrder);
      for (const step of sorted) {
        const dur = step.durationMs ?? 30_000;
        const label = safeType(step.agentType) ? AGENT_CONFIGS[safeType(step.agentType)!].label : step.agentType;
        lines.push({ ts: cursor - dur, agent: label, level: "info", text: `Started → ${step.taskDescription ?? step.agentType}` });
        if (step.status === "completed") {
          lines.push({ ts: cursor, agent: label, level: "result", text: `Done in ${(dur / 1000).toFixed(1)}s — ${step.output?.slice(0, 80) ?? ""}` });
        } else if (step.status === "failed") {
          lines.push({ ts: cursor, agent: label, level: "warn", text: `Failed: ${step.errorMessage ?? "unknown"}` });
        }
        cursor += 1500;
      }
      lines.push({ ts: now - 1000, agent: "Orchestrator", level: "result", text: "✓ Swarm completed — result ready" });
    }
    lines.sort((a, b) => a.ts - b.ts);
    queueMicrotask(() => setTerminalLines(lines));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Process action tags server-side when result arrives ──────────────────
  const actionTagsProcessed = useRef(false);
  useEffect(() => {
    const result = rawResult;
    if (!result || actionTagsProcessed.current) return;
    if (!result.includes("[MAP_ACTION:") && !result.includes("[SCHEDULER_ACTION:")) {
      // No tags — just clean and display (deferred to avoid sync setState in effect)
      Promise.resolve().then(() => {
        setProcessedResult(parseAllCards(result).text);
        setActionsProcessed(true);
      });
      return;
    }
    actionTagsProcessed.current = true;

    fetch(`/api/swarm/${swarmTaskId}/process-actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result }),
    })
      .then((r) => r.json())
      .then((data: { tripCards: typeof tripCards; schedulerEvents: typeof schedulerEvents; processedResult: string }) => {
        setTripCards(data.tripCards ?? []);
        setSchedulerEvents(data.schedulerEvents ?? []);
        setProcessedResult(parseAllCards(data.processedResult ?? result).text);
        setActionsProcessed(true);
        if ((data.tripCards ?? []).length > 0) window.dispatchEvent(new CustomEvent("trip-saved"));
        if ((data.schedulerEvents ?? []).length > 0) window.dispatchEvent(new CustomEvent("scheduler-refresh"));
      })
      .catch((e) => {
        console.error("[swarm] process-actions failed:", e);
        setProcessedResult(parseAllCards(result).text);
        setActionsProcessed(true);
      });
  }, [rawResult, swarmTaskId]);

  useEffect(() => { statusRef.current = status; }, [status]);

  // ── SSE subscription ──────────────────────────────────────────────────────
  useEffect(() => {
    if (["completed", "failed"].includes(statusRef.current)) return;
    let es: EventSource | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let reconnectDelay = 500;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      es = new EventSource(`/api/swarm/${swarmTaskId}/stream`);
      setSseConnected(false);
      let isDone = false;

      es.onopen = () => { setSseConnected(true); reconnectDelay = 500; addTerminalLine({ ts: Date.now(), agent: "System", level: "info", text: "SSE stream connected ✓" }); };
      es.onerror = () => {
        setSseConnected(false); es?.close();
        if (!unmounted && !isDone) reconnectTimeout = setTimeout(() => { reconnectDelay = Math.min(reconnectDelay * 2, 8000); connect(); }, reconnectDelay);
      };
      es.onmessage = (e) => {
        try {
          const event = JSON.parse(e.data) as SwarmEvent | { event: string; status?: string; plan?: OrchestratorPlan; result?: string; message?: string };
          if (event.event === "done" || event.event === "timeout") { isDone = true; es?.close(); setSseConnected(false); return; }
          // Auth/not-found errors from the stream server — stop retrying and show message
          if (event.event === "auth_error" || event.event === "not_found") {
            isDone = true; es?.close(); setSseConnected(false);
            setStatus("failed");
            addTerminalLine({ ts: Date.now(), agent: "System", level: "warn", text: (event as { message?: string }).message ?? "Session expired — please refresh." });
            return;
          }
          if (event.event === "heartbeat" && "status" in event) { setStatus(event.status as string); return; }
          if (event.event === "plan_ready" && "plan" in event) {
            setPlan(event.plan!); setStatus("running");
            addTerminalLine({ ts: Date.now(), agent: "Orchestrator", level: "tool", text: `Plan ready — ${event.plan!.steps.length} agents queued` });
            return;
          }
          if (event.event === "completed" && "result" in event) {
            isDone = true; setRawResult(event.result!); setStatus("completed");
            addTerminalLine({ ts: Date.now(), agent: "Orchestrator", level: "result", text: "✓ Swarm completed — result ready" });
            return;
          }
          if (event.event === "failed") { isDone = true; setStatus("failed"); return; }
          if (event.event === "paused") { setStatus("paused"); addTerminalLine({ ts: Date.now(), agent: "System", level: "warn", text: "Swarm paused — awaiting feedback" }); return; }
          if (event.event === "resumed") { setStatus("running"); addTerminalLine({ ts: Date.now(), agent: "System", level: "info", text: "Swarm resumed" }); return; }

          const swarmEv = event as SwarmEvent;
          processEvent(swarmEv);
          const tLine = eventToTerminalLine(swarmEv);
          if (tLine) addTerminalLine(tLine);
          const dMsg = maybeDebateMessage(swarmEv, steps);
          if (dMsg) setDebateMessages((prev) => [...prev, dMsg]);
        } catch (err) { console.error("[SSE] parse error:", err); }
      };

    };

    connect();
    return () => { unmounted = true; if (reconnectTimeout) clearTimeout(reconnectTimeout); es?.close(); setSseConnected(false); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swarmTaskId]);

  const displayResult = processedResult ?? (rawResult ? parseAllCards(rawResult).text : null);
  const isCompleted = status === "completed";

  return (
    <div className="flex flex-col gap-5">

      {/* ── Goal banner ─────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/60 backdrop-blur-sm px-5 py-4 flex flex-col gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">Goal</span>
            {sseConnected && (
              <span className="flex items-center gap-1 text-[10px] text-green-500 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block" />
                Live
              </span>
            )}
          </div>
          <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed">{initialGoal}</p>
        </div>
        {/* Controls below the goal text — avoids side-by-side squish on laptop */}
        <SwarmControlPanel
          swarmTaskId={swarmTaskId}
          status={status as "pending" | "running" | "paused" | "completed" | "failed"}
          completedSteps={completedSteps}
          totalSteps={Math.max(totalSteps, plan?.steps.length ?? 0)}
          onStatusChange={setStatus}
        />
      </div>

      {/* ── Terminal live feed ──────────────────────────────────────────── */}
      <LiveTerminal lines={terminalLines} />

      {/* ── Agent pipeline card (appears once plan is ready) ────────────── */}
      {plan && (
        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/60 p-4">
          <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3">Agent Pipeline</p>
          <TaskGraph plan={plan} completedSteps={completedOrders} runningSteps={runningOrders} />
          {steps.length > 0 && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-gray-100 dark:border-gray-700 pt-3">
              {steps.map(s => {
                const cfg = AGENT_CONFIGS[s.agentType as keyof typeof AGENT_CONFIGS];
                return (
                  <div key={s.stepId} className="flex items-center justify-between text-[10px] bg-gray-50 dark:bg-gray-700/40 rounded-lg px-2.5 py-1.5">
                    <span className="font-semibold text-gray-700 dark:text-gray-300 truncate">{cfg?.label ?? s.agentType}</span>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {s.status === "completed" && <span className="text-green-500">✓</span>}
                      {s.status === "running" && <span className="text-blue-500 animate-pulse">⟳</span>}
                      {s.durationMs != null && <span className="text-gray-400">{(s.durationMs / 1000).toFixed(1)}s</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {plan.summary && (
            <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-3 border-t border-gray-100 dark:border-gray-700 pt-2 leading-relaxed">{plan.summary}</p>
          )}
        </div>
      )}

      {/* ── Agent live cards ─────────────────────────────────────────────── */}
      {steps.length > 0 && (
        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/60 p-4">
          <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3">Agents</p>
          <div className="space-y-2.5">
            {steps.map((step) => (
              <AgentLiveCard key={step.stepId} {...step} />
            ))}
          </div>
        </div>
      )}

      {/* ── Planning / pending state ─────────────────────────────────────── */}
      {steps.length === 0 && ["pending", "running"].includes(status) && (
        <div className="rounded-xl border border-dashed border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/10 py-14 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-blue-300 border-t-blue-600 animate-spin" />
          <p className="text-sm text-blue-700 dark:text-blue-300 font-medium">Orchestrator is planning the swarm…</p>
          <p className="text-xs text-blue-400">This usually takes 5–10 seconds</p>
        </div>
      )}

      {/* ── Debate messages ──────────────────────────────────────────────── */}
      {debateMessages.length > 0 && <DebateUI messages={debateMessages} />}

      {/* ── Final Result ─────────────────────────────────────────────────── */}
      {displayResult && isCompleted && (
        <div className="rounded-2xl border border-green-200 dark:border-green-800/60 bg-white dark:bg-gray-800/60 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-green-100 dark:border-green-800/40 bg-green-50/80 dark:bg-green-900/20">
            <span className="text-base">✅</span>
            <p className="text-xs font-bold text-green-700 dark:text-green-400 uppercase tracking-widest">Final Result</p>
            {!actionsProcessed && (
              <span className="ml-auto flex items-center gap-1.5 text-[10px] text-amber-600 dark:text-amber-400">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse inline-block" />
                Saving trips &amp; events…
              </span>
            )}
            {actionsProcessed && (tripCards.length > 0 || schedulerEvents.length > 0) && (
              <span className="ml-auto text-[10px] text-green-600 dark:text-green-400 font-semibold">
                ✓ {tripCards.length} trip{tripCards.length !== 1 ? "s" : ""} + {schedulerEvents.length} event{schedulerEvents.length !== 1 ? "s" : ""} saved
              </span>
            )}
          </div>
          <div className="p-5">
            <GenerativeResult
              text={displayResult}
              tripCards={tripCards}
              schedulerEvents={schedulerEvents}
            />
          </div>
        </div>
      )}

      {/* ── Failed state ─────────────────────────────────────────────────── */}
      {status === "failed" && (
        <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-5">
          <p className="text-sm font-medium text-red-700 dark:text-red-400">❌ Swarm was aborted or failed. All agents halted.</p>
        </div>
      )}

    </div>
  );
}

