import type { HttpMethod } from "./http";

export interface QueuedWrite {
  opId: string;
  path: string;
  method: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  idempotencyKey?: string;
  baseUrl?: string;
  createdAt: number;
  attempts: number;
  lastError: string | null;
  replayable: boolean;
}

export type NewQueuedWrite = Omit<QueuedWrite, "createdAt" | "attempts" | "lastError" | "replayable"> & {
  replayable?: boolean;
};

export interface PendingSummary {
  total: number;
  replayable: number;
  manual: number;
}

export interface ReplayResult {
  succeeded: string[];
  failed: string[];
  skipped: string[];
}

export type OutboxSender = (operation: QueuedWrite) => Promise<unknown>;
