import type { AGENT_AUTONOMY_TIERS, AGENT_ID, AGENT_SCOPES, AGENT_STAGES } from "./agent-registry.js";

export type AgentScope = (typeof AGENT_SCOPES)[keyof typeof AGENT_SCOPES];

export type AgentId = (typeof AGENT_ID)[keyof typeof AGENT_ID];

export type AgentAutonomyTier = (typeof AGENT_AUTONOMY_TIERS)[keyof typeof AGENT_AUTONOMY_TIERS];

export type AgentStage = (typeof AGENT_STAGES)[number];

export interface AgentDefinitionInput {
  id: AgentId;
  displayName: string;
  scopes: readonly AgentScope[];
  tier: AgentAutonomyTier;
  taskLabels: readonly string[];
  costCapEnv: string;
  featureFlagKey: string;
  never: readonly string[];
  stage: AgentStage;
}

export interface AgentDefinition extends AgentDefinitionInput {
  autonomyTier: AgentAutonomyTier;
  tasks: readonly string[];
  neverList: readonly string[];
}
