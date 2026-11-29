import type { AgentLeaseStore } from "@nnact/agent-kit";

export interface WorkSourceOptions {
  store: AgentLeaseStore;
  limit?: number;
  maxAttempts?: number;
  now?: Date;
}

export interface WorkItem {
  orgId: string;
  leaseKey: string;
  task: string;
  payload: Record<string, unknown>;
}

export type WorkSource = (limit: number, now: Date) => Promise<WorkItem[]>;
