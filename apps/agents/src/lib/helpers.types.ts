import type { AgentScope } from "@nnact/shared";

export interface AgentTokenInput {
  orgId: string;
  agentId: string;
  legacyAgentId: string;
  scopes: AgentScope[];
  secret?: string;
  now?: number;
  ttlSeconds?: number;
}
