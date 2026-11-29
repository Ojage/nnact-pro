import type { AgentId } from "@nnact/shared";

export type AgentRunOutcome =
  | "success"
  | "failure"
  | "dead_letter"
  | "cost_cap_denied"
  | "skipped";

export interface AgentRunLogFields {
  agentId: AgentId;
  orgId: string | null;
  task: string;
  promptVersion?: string | null;
  model?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  costCents?: number | null;
  outcome?: AgentRunOutcome | null;
  error?: string | null;
  latencyMs?: number | null;
  leaseId?: string | null;
  attempt?: number | null;
}

export interface AgentRunLogEvent {
  event: "agent.run.start" | "agent.run.finish";
  level: "info" | "warn";
  timestamp: string;
  agentId: AgentId;
  orgId: string | null;
  task: string;
  promptVersion: string | null;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costCents: number | null;
  outcome: AgentRunOutcome | null;
  error: string | null;
  latencyMs: number | null;
  leaseId: string | null;
  attempt: number | null;
}

export interface AgentRunLogger {
  start(fields: AgentRunLogFields): void | Promise<void>;
  finish(fields: AgentRunLogFields): void | Promise<void>;
}

export type AgentLogSink = (event: AgentRunLogEvent) => void | Promise<void>;
