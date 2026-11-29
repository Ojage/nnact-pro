import type { AgentPlatformApi } from "./platform/api.js";
import type { AgentOffice } from "./platform/office.js";
import type { AgentLoop, AgentWorkContext } from "@nnact/agent-kit";
import type { AgentId } from "@nnact/shared";

export type AgentHandler = (api: AgentPlatformApi, office: AgentOffice, context: AgentWorkContext) => Promise<void>;

export interface Worker {
  agentId: AgentId;
  api: AgentPlatformApi;
  office: AgentOffice;
  loop: AgentLoop;
}
