import type { AgentLease, AgentLeaseStore } from "./lease.js";
import type { AgentId, AgentScope } from "@nnact/shared";
import type { AgentRunLogger } from "./logger.js";
import type { AgentKillSwitch } from "./kill-switch.js";
import type { AgentCostGuard } from "./cost-guard.js";

export interface AgentWorkResult {
  model?: string | null;
  promptVersion?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  costCents?: number | null;
  output?: Record<string, unknown>;
}

export interface AgentWorkContext {
  lease: AgentLease;
  agentId: AgentId;
  orgId: string;
  task: string;
  scopes: readonly AgentScope[];
  attempt: number;
  maxAttempts: number;
  signal: AbortSignal;
}

export type AgentLoopErrorPhase = "tick" | "work" | "renew" | "logger";

export interface AgentLoopErrorContext {
  agentId: AgentId;
  phase: AgentLoopErrorPhase;
  leaseKey?: string;
}

export interface AgentLoopOptions {
  agentId: AgentId;
  store: AgentLeaseStore;
  work: (context: AgentWorkContext) => Promise<AgentWorkResult | undefined>;
  logger?: AgentRunLogger;
  killSwitch?: AgentKillSwitch;
  costGuard?: AgentCostGuard;
  pollIntervalMs?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  leaseTtlMs?: number;
  renewEveryMs?: number;
  renewTtlMs?: number;
  now?: () => Date;
  onError?: (error: unknown, context: AgentLoopErrorContext) => void;
}

export interface AgentLoopTickResult {
  due: number;
  acquired: number;
  completed: number;
  retried: number;
  deadLettered: number;
  denied: number;
  failed: number;
}

export interface AgentLoop {
  readonly running: boolean;
  start(): void;
  stop(): void;
  tick(): Promise<AgentLoopTickResult>;
}
