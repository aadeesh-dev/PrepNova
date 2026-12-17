"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Cpu, ChevronDown, Zap, FlaskConical, BarChart3, PenLine, ScanSearch, AlertCircle } from "lucide-react";
import type { ModelInfo } from "@/app/api/models/route";
import { cn } from "@/lib/utils";

const AGENT_TYPES = ["researcher", "analyst", "writer", "reviewer"] as const;
type AgentKey = (typeof AGENT_TYPES)[number];

const AGENT_META: Record<AgentKey, { label: string; icon: React.ReactNode; description: string; color: string; bg: string; border: string }> = {
  researcher: {
    label: "Concept Explorer",
    icon: <FlaskConical className="w-4 h-4" />,
    description: "Gathers core NCERT/exam concepts & formulas",
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-50 dark:bg-blue-900/20",
    border: "border-blue-200 dark:border-blue-700",
  },
  analyst: {
    label: "Practice Analyst",
    icon: <BarChart3 className="w-4 h-4" />,
    description: "Builds solved examples & exam weightage",
    color: "text-violet-600 dark:text-violet-400",
    bg: "bg-violet-50 dark:bg-violet-900/20",
    border: "border-violet-200 dark:border-violet-700",
  },
  writer: {
    label: "Study Guide Writer",
    icon: <PenLine className="w-4 h-4" />,
    description: "Compiles crisp notes & revision tasks",
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    border: "border-emerald-200 dark:border-emerald-700",
  },
  reviewer: {
    label: "Exam Coach",
    icon: <ScanSearch className="w-4 h-4" />,
    description: "Verifies accuracy & highlights common traps",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-900/20",
    border: "border-amber-200 dark:border-amber-700",
  },
};

const EXAMPLE_GOALS = [
  "Master Rotational Motion for JEE Mains: core concepts, moment of inertia table, 5 solved numericals, and a 3-day revision schedule",
  "Build a complete NEET revision pack for Human Physiology with high-yield NCERT points and 5 practice MCQs",
  "Create a 7-day Class 12 Board crash plan for Organic Chemistry named reactions with daily scheduler tasks",
];

interface AgentModelOverride {
  model: string;
  provider: "gemini" | "ollama";
}
type AgentModels = Partial<Record<AgentKey, AgentModelOverride>>;

// ── Inline model dropdown for a single agent card ─────────────────────────────
function AgentModelDropdown({
  models,
  value,
  onChange,
  disabled,
}: {
  models: ModelInfo[];
  value: AgentModelOverride | undefined;
  onChange: (v: AgentModelOverride | undefined) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const isGemini = value?.provider === "gemini";
  const isOllama = value?.provider === "ollama";
  const geminiModels = models.filter((m) => m.provider === "gemini");
  const ollamaModels = models.filter((m) => m.provider === "ollama");

  const displayLabel = value ? value.model.split(":")[0] : "Auto";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        disabled={disabled}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          value
            ? isGemini
              ? "bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-700 text-purple-700 dark:text-purple-300"
              : "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700 text-green-700 dark:text-green-300"
            : "bg-gray-100 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-500"
        )}
      >
        {isGemini ? <Sparkles className="w-3 h-3 flex-shrink-0" /> : isOllama ? <Cpu className="w-3 h-3 flex-shrink-0" /> : <Zap className="w-3 h-3 flex-shrink-0" />}
        <span className="max-w-[100px] truncate">{displayLabel}</span>
        <ChevronDown className={cn("w-3 h-3 flex-shrink-0 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute z-50 right-0 bottom-full mb-1.5 w-56 rounded-xl border border-gray-200 dark:border-gray-700
                        bg-white dark:bg-gray-800 shadow-2xl ring-1 ring-black/5 dark:ring-white/5 overflow-hidden">
          <div className="p-1.5 max-h-60 overflow-y-auto">
            {/* Auto */}
            <button
              type="button"
              onClick={() => { onChange(undefined); setOpen(false); }}
              className={cn(
                "w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-left transition-colors",
                !value
                  ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                  : "hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300"
              )}
            >
              <Zap className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-xs">Auto</div>
                <div className="text-[10px] text-gray-400 dark:text-gray-500">Circuit-breaker picks best model</div>
              </div>
              {!value && <span className="text-blue-500 text-xs">✓</span>}
            </button>

            {/* Gemini section */}
            {geminiModels.length > 0 && (
              <div className="mt-1">
                <div className="px-2.5 pt-2 pb-1 text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                  ✦ Cloud
                </div>
                {geminiModels.map((m) => {
                  const sel = value?.model === m.id && value?.provider === "gemini";
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => { onChange({ model: m.id, provider: "gemini" }); setOpen(false); }}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors",
                        sel
                          ? "bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300"
                          : "hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300"
                      )}
                    >
                      <Sparkles className="w-3 h-3 text-purple-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{m.name}</div>
                        <div className="text-[10px] text-gray-400 truncate">{m.description}</div>
                      </div>
                      {sel && <span className="text-purple-500 text-xs">✓</span>}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Ollama section */}
            {ollamaModels.length > 0 && (
              <div className="mt-1">
                <div className="px-2.5 pt-2 pb-1 text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                  ◈ Local
                </div>
                {ollamaModels.map((m) => {
                  const sel = value?.model === m.id && value?.provider === "ollama";
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => { onChange({ model: m.id, provider: "ollama" }); setOpen(false); }}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors",
                        sel
                          ? "bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300"
                          : "hover:bg-gray-50 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300"
                      )}
                    >
                      <Cpu className="w-3 h-3 text-green-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{m.name.split(":")[0]}</div>
                        <div className="text-[10px] text-gray-400 truncate">{m.description}</div>
                      </div>
                      {sel && <span className="text-green-500 text-xs">✓</span>}
                    </button>
                  );
                })}
              </div>
            )}

            {models.length === 0 && (
              <div className="px-3 py-4 text-xs text-gray-400 text-center">Loading models…</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Agent card ─────────────────────────────────────────────────────────────────
function AgentCard({
  agentKey,
  models,
  value,
  onChange,
  disabled,
}: {
  agentKey: AgentKey;
  models: ModelInfo[];
  value: AgentModelOverride | undefined;
  onChange: (v: AgentModelOverride | undefined) => void;
  disabled: boolean;
}) {
  const meta = AGENT_META[agentKey];
  return (
    <div className={cn(
      "flex items-center gap-3 px-3.5 py-3 rounded-xl border transition-colors",
      value ? `${meta.bg} ${meta.border}` : "bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700"
    )}>
      {/* Icon + label */}
      <div className={cn("flex-shrink-0 p-2 rounded-lg", meta.bg, meta.color)}>
        {meta.icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className={cn("text-sm font-semibold", value ? meta.color : "text-gray-800 dark:text-gray-200")}>
          {meta.label}
        </p>
        <p className="text-[11px] text-gray-400 dark:text-gray-500 truncate">{meta.description}</p>
      </div>
      {/* Dropdown */}
      <AgentModelDropdown
        models={models}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    </div>
  );
}

// ── Main form ─────────────────────────────────────────────────────────────────
export default function SwarmStartForm() {
  const router = useRouter();
  const [goal, setGoal] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [agentModels, setAgentModels] = useState<AgentModels>({});
  const [showAgentConfig, setShowAgentConfig] = useState(false);

  useEffect(() => {
    fetch("/api/models")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data?.models) setModels(data.models.filter((m: ModelInfo) => m.available)); })
      .catch(() => {});
  }, []);

  const handleAgentModelChange = (agent: AgentKey, override: AgentModelOverride | undefined) => {
    setAgentModels((prev) => {
      const next = { ...prev };
      if (override) next[agent] = override; else delete next[agent];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() || goal.trim().length < 10) {
      setError("Please enter a goal of at least 10 characters.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/swarm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: goal.trim(),
          agentModels: Object.keys(agentModels).length > 0 ? agentModels : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start swarm");
      router.push(`/dashboard/swarm/${data.swarmTaskId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start swarm");
      setIsSubmitting(false);
    }
  };

  const overrideCount = Object.keys(agentModels).length;
  const charCount = goal.length;
  const tooShort = goal.trim().length > 0 && goal.trim().length < 10;

  return (
    <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm">
      <div className="p-6">

        {/* Header */}
        <div className="mb-5">
          <h2 className="text-base font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <span className="text-xl">🐝</span> Start New Swarm
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Give the swarm a complex goal. It decomposes it into steps and assigns specialized agents to each one.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Goal textarea */}
          <div>
            <textarea
              id="swarm-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Research the top 5 database solutions for a SaaS startup and write a detailed comparison with pricing, scalability, and trade-offs…"
              rows={4}
              maxLength={2000}
              className={cn(
                "w-full text-sm px-4 py-3 rounded-xl border-2 transition-all resize-none",
                "bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100",
                "placeholder:text-gray-400 dark:placeholder:text-gray-500",
                "focus:outline-none",
                tooShort
                  ? "border-red-300 dark:border-red-700 focus:border-red-400"
                  : "border-gray-200 dark:border-gray-600 focus:border-blue-500 dark:focus:border-blue-400"
              )}
              disabled={isSubmitting}
            />
            <div className="flex items-center justify-between mt-1 px-1">
              {tooShort
                ? <span className="text-[11px] text-red-500">Goal must be at least 10 characters</span>
                : <span className="text-[11px] text-gray-400">Be specific — the more detail, the better the result</span>
              }
              <span className={cn("text-[11px] font-mono", charCount > 1800 ? "text-amber-500" : "text-gray-400")}>
                {charCount}/2000
              </span>
            </div>
          </div>

          {/* Example chips */}
          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Try an example</p>
            <div className="flex flex-col gap-1.5">
              {EXAMPLE_GOALS.map((eg, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setGoal(eg)}
                  disabled={isSubmitting}
                  className="w-full text-left text-xs px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700
                             text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50
                             hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50
                             dark:hover:border-blue-700 dark:hover:text-blue-400 dark:hover:bg-blue-900/10
                             disabled:opacity-50 transition-colors line-clamp-1"
                >
                  {eg}
                </button>
              ))}
            </div>
          </div>

          {/* ── Agent model configuration ──────────────────────────────────── */}
          <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAgentConfig((p) => !p)}
              className="w-full flex items-center gap-2.5 px-4 py-3
                         hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="grid grid-cols-2 gap-0.5 flex-shrink-0">
                  {AGENT_TYPES.map((a) => (
                    <div
                      key={a}
                      className={cn(
                        "w-2 h-2 rounded-sm transition-colors",
                        agentModels[a]
                          ? AGENT_META[a].bg + " " + AGENT_META[a].color
                          : "bg-gray-200 dark:bg-gray-600"
                      )}
                    />
                  ))}
                </div>
                <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                  Agent Models
                </span>
                {overrideCount > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30
                                   text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                    {overrideCount}/{AGENT_TYPES.length} overridden
                  </span>
                ) : (
                  <span className="text-[11px] text-gray-400 dark:text-gray-500">All on Auto</span>
                )}
              </div>
              <ChevronDown className={cn(
                "w-4 h-4 text-gray-400 transition-transform duration-200 flex-shrink-0",
                showAgentConfig && "rotate-180"
              )} />
            </button>

            {showAgentConfig && (
              <div className="border-t border-gray-200 dark:border-gray-700 p-4 space-y-2.5 bg-gray-50/60 dark:bg-gray-900/20">
                <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed mb-3">
                  Override the AI model for each agent. Leave as{" "}
                  <span className="font-semibold text-gray-700 dark:text-gray-300">Auto</span> to let the
                  circuit-breaker pick the best available model. Local models appear if you&apos;ve configured
                  your Ollama URL in{" "}
                  <span className="font-semibold text-gray-700 dark:text-gray-300">Settings → Preferences</span>.
                </p>

                {models.length === 0 && (
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-900/20
                                  border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    No models loaded — check your Gemini API key or Ollama endpoint in Settings.
                  </div>
                )}

                <div className="space-y-2">
                  {AGENT_TYPES.map((agent) => (
                    <AgentCard
                      key={agent}
                      agentKey={agent}
                      models={models}
                      value={agentModels[agent]}
                      onChange={(v) => handleAgentModelChange(agent, v)}
                      disabled={isSubmitting}
                    />
                  ))}
                </div>

                {/* Reset all */}
                {overrideCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setAgentModels({})}
                    className="text-[11px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 underline transition-colors"
                  >
                    Reset all to Auto
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-900/20
                            border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-xs">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            id="swarm-start-btn"
            disabled={isSubmitting || goal.trim().length < 10}
            className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white
                       bg-gradient-to-r from-blue-600 to-indigo-600
                       hover:from-blue-700 hover:to-indigo-700
                       disabled:opacity-50 disabled:cursor-not-allowed
                       transition-all duration-200 shadow-md hover:shadow-lg
                       active:scale-[0.99]"
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                Launching swarm…
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                🐝 Launch Agent Swarm
                {overrideCount > 0 && (
                  <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">
                    {overrideCount} custom model{overrideCount !== 1 ? "s" : ""}
                  </span>
                )}
              </span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
