import type { AgentOfficeEvent } from "@nnact/shared";

export type OfficeEventType = "agent" | "approvals" | "step" | "log";

export interface StoredEvent {
  id: number;
  orgId: string | null;
  agentId: string;
  type: OfficeEventType;
  payload: Record<string, unknown>;
}

export interface Subscriber {
  orgId: string;
  userId: string;
  /** Last event id this subscriber has seen. */
  cursor: number;
  send: (id: number, event: AgentOfficeEvent) => void;
}
