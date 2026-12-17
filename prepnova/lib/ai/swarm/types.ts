import { z } from "zod";

// ============================================
// AGENT TYPES
// ============================================

export const AgentType = z.enum([
  "orchestrator",
  "researcher",
  "analyst",
  "writer",
  "reviewer",
]);
export type AgentType = z.infer<typeof AgentType>;

export const Provider = z.enum(["gemini", "ollama"]);
export type Provider = z.infer<typeof Provider>;

// ============================================
// STATUS TYPES
// ============================================

export const StepStatus = z.enum(["queued", "running", "completed", "failed"]);
export type StepStatus = z.infer<typeof StepStatus>;

export const SwarmStatus = z.enum([
  "pending",
  "running",
  "paused",
  "completed",
  "failed",
]);
export type SwarmStatus = z.infer<typeof SwarmStatus>;

// ============================================
// PLAN & STEP DATA STRUCTURES
// ============================================

/** A single planned step in the orchestrator's plan */
export const PlanStep = z.object({
  stepOrder: z.number().int().min(0),
  agentType: AgentType,
  taskDescription: z.string(),
  // Optional: list of stepOrder indices this step depends on (must be complete first)
  dependsOn: z.array(z.number()).optional().default([]),
  // Whether this step can run in parallel with same-batch steps
  canParallelize: z.boolean().optional().default(false),
});
export type PlanStep = z.infer<typeof PlanStep>;

/** The full orchestrator plan */
export const OrchestratorPlan = z.object({
  summary: z.string(),
  steps: z.array(PlanStep),
});
export type OrchestratorPlan = z.infer<typeof OrchestratorPlan>;

// ============================================
// REAL-TIME EVENT TYPES (SSE)
// ============================================

/** Base event structure published to Redis and streamed via SSE */
export const SwarmEvent = z.discriminatedUnion("event", [
  z.object({
    event: z.literal("started"),
    swarmTaskId: z.string(),
    goal: z.string(),
  }),
  z.object({
    event: z.literal("plan_ready"),
    swarmTaskId: z.string(),
    plan: OrchestratorPlan,
  }),
  z.object({
    event: z.literal("step_started"),
    swarmTaskId: z.string(),
    stepId: z.string(),
    agentType: AgentType,
    taskDescription: z.string(),
    provider: Provider,
  }),
  z.object({
    event: z.literal("step_complete"),
    swarmTaskId: z.string(),
    stepId: z.string(),
    agentType: AgentType,
    outputPreview: z.string(), // First 200 chars of output for live preview
    durationMs: z.number(),
    provider: Provider,
  }),
  z.object({
    event: z.literal("step_failed"),
    swarmTaskId: z.string(),
    stepId: z.string(),
    agentType: AgentType,
    errorMessage: z.string(),
  }),
  z.object({
    event: z.literal("paused"),
    swarmTaskId: z.string(),
    reason: z.string(),
  }),
  z.object({
    event: z.literal("resumed"),
    swarmTaskId: z.string(),
    feedbackMessage: z.string(),
  }),
  z.object({
    event: z.literal("completed"),
    swarmTaskId: z.string(),
    result: z.string(),
  }),
  z.object({
    event: z.literal("failed"),
    swarmTaskId: z.string(),
    errorMessage: z.string(),
  }),
]);
export type SwarmEvent = z.infer<typeof SwarmEvent>;

// ============================================
// AGENT CONFIG
// ============================================

export interface AgentConfig {
  type: AgentType;
  label: string;
  emoji: string;
  description: string;
  // Preferred provider — circuit breaker may override
  preferredProvider: Provider;
  preferredModel: string;
  // Fallback if preferred is unavailable
  fallbackProvider: Provider;
  fallbackModel: string;
  // Temperature setting (0.0-1.0)
  temperature: number;
}

export const AGENT_CONFIGS: Record<Exclude<AgentType, "orchestrator">, AgentConfig> = {
  researcher: {
    type: "researcher",
    label: "Concept Explorer",
    emoji: "🔍",
    description: "Gathers NCERT/exam concepts, key definitions, and core formulas",
    preferredProvider: "gemini",
    preferredModel: "gemini-2.5-flash",
    fallbackProvider: "ollama",
    fallbackModel: "llama3.2:3b",
    temperature: 0.3,
  },
  analyst: {
    type: "analyst",
    label: "Practice Analyst",
    emoji: "📊",
    description: "Maps exam weightage, common mistakes, and worked numericals",
    preferredProvider: "gemini",
    preferredModel: "gemini-2.5-flash",
    fallbackProvider: "ollama",
    fallbackModel: "llama3.2:3b",
    temperature: 0.4,
  },
  writer: {
    type: "writer",
    label: "Study Guide Writer",
    emoji: "✍️",
    description: "Compiles crisp revision notes, formula sheets, and study tasks",
    preferredProvider: "gemini",
    preferredModel: "gemini-2.5-flash",
    fallbackProvider: "ollama",
    fallbackModel: "llama3.2:3b",
    temperature: 0.7,
  },
  reviewer: {
    type: "reviewer",
    label: "Exam Coach",
    emoji: "🔎",
    description: "Verifies accuracy, catches formula traps, and adds exam tips",
    preferredProvider: "gemini",
    preferredModel: "gemini-2.5-flash",
    fallbackProvider: "ollama",
    fallbackModel: "llama3.2:3b",
    temperature: 0.2,
  },
};

// ============================================
// PER-AGENT MODEL OVERRIDES
// ============================================

/**
 * User-specified model overrides for each agent type.
 * When present, these override the default AGENT_CONFIGS preferences.
 *
 * Example: { researcher: { model: "gemini-2.5-pro", provider: "gemini" },
 *            writer: { model: "llama3.2:3b", provider: "ollama" } }
 */
export interface AgentModelOverride {
  model: string;
  provider: "gemini" | "ollama";
}

export type AgentModelOverrides = Partial<
  Record<Exclude<AgentType, "orchestrator">, AgentModelOverride>
>;

// ============================================
// DB ROW TYPES
// ============================================

export interface SwarmTaskRow {
  id: string;
  userId: string;
  goal: string;
  status: string;
  plan: unknown;
  finalResult: string | null;
  pauseReason: string | null;
  pausedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentStepRow {
  id: string;
  swarmTaskId: string;
  agentType: string;
  status: string;
  inputContext: string | null;
  output: string | null;
  model: string | null;
  provider: string | null;
  durationMs: number | null;
  errorMessage: string | null;
  stepOrder: number;
  createdAt: Date;
  completedAt: Date | null;
}
