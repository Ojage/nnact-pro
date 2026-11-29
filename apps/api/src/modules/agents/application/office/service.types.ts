import type { agentRuns } from "@nnact/db";

export interface HeartbeatRow {
  agentId: string;
  status: string;
  currentRunId: string | null;
  currentTask: string | null;
  currentLabel: string | null;
  stepName: string | null;
  stepIndex: number;
  stepCount: number;
  runStartedAt: Date | null;
  version: string | null;
  promptVersion: string | null;
  lastSeenAt: Date;
}

export type RunRow = typeof agentRuns.$inferSelect;
