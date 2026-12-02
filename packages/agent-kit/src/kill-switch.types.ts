import type { AgentId } from "@nnact/shared";

export type AgentKillSwitch = (agentId: AgentId) => boolean | Promise<boolean>;

export interface AgentKillSwitchOptions {
  env?: Record<string, string | undefined>;
  enabledByDefault?: readonly AgentId[];
}
