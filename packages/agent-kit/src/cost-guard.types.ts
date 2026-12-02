import type { AgentId } from "@nnact/shared";

export interface AgentCostCheck {
  agentId: AgentId;
  orgId: string;
}

export interface AgentCostDecision {
  allowed: boolean;
  spendCents: number | null;
  capCents: number | null;
  reason: string | null;
}

export interface AgentCostGuard {
  check(input: AgentCostCheck): Promise<AgentCostDecision>;
}

export interface AgentCostGuardOptions {
  getSpendCents: (agentId: AgentId, orgId: string) => number | Promise<number>;
  env?: Record<string, string | undefined>;
}
