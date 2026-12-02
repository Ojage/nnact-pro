import { AGENT_REGISTRY, type AgentId } from "@nnact/shared";
import { toErrorMessage } from "./util.js";
import type { AgentCostGuard, AgentCostGuardOptions } from "./cost-guard.types.js";
export type { AgentCostCheck, AgentCostDecision, AgentCostGuard, AgentCostGuardOptions } from "./cost-guard.types.js";

export function agentCostCapEnv(agentId: AgentId): string {
  return AGENT_REGISTRY[agentId].costCapEnv;
}

export function parseCostCap(value: string | undefined): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const cap = Number(trimmed);
  return Number.isSafeInteger(cap) && cap >= 0 ? cap : null;
}

export function createAgentCostGuard(options: AgentCostGuardOptions): AgentCostGuard {
  const env = options.env ?? process.env;
  return {
    async check(input) {
      const capCents = parseCostCap(env[agentCostCapEnv(input.agentId)]);
      if (capCents === null) {
        return { allowed: false, spendCents: null, capCents: null, reason: "invalid cost cap" };
      }
      try {
        const spendCents = await options.getSpendCents(input.agentId, input.orgId);
        if (!Number.isFinite(spendCents) || spendCents < 0) {
          return { allowed: false, spendCents: null, capCents, reason: "invalid spend" };
        }
        if (spendCents >= capCents) {
          return { allowed: false, spendCents, capCents, reason: "cost cap exceeded" };
        }
        return { allowed: true, spendCents, capCents, reason: null };
      } catch (error) {
        return { allowed: false, spendCents: null, capCents, reason: `spend check failed: ${toErrorMessage(error)}` };
      }
    },
  };
}
