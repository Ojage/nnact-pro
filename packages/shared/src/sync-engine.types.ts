import type { EnvironmentKind, OutboxAction, SyncOpV2DTO, SyncPullResponseDTO, SyncPushResultV2DTO } from "./sync.types.js";

/** One queued local change, as the engine sees it. */
export interface OutboxEntry {
  op: SyncOpV2DTO;
  /** Attempts made so far. */
  attempts: number;
  /** Epoch ms before which the entry is not retried. */
  nextAttemptAt: number;
  state: "pending" | "conflict" | "needs_attention" | "dead_letter";
  lastError: string | null;
  conflictId: string | null;
  createdAt: number;
}

/**
 * The device's transactional local database. Implementations: expo-sqlite on
 * the technician app, IndexedDB in the browser and desktop shell. Never plain
 * key-value storage.
 */
export interface SyncStore {
  enqueue(op: SyncOpV2DTO, now: number): Promise<void>;
  /** Pending entries due at `now`, oldest first. */
  due(now: number, limit: number): Promise<OutboxEntry[]>;
  /** Records the outcome of one entry. `synced` removes it. */
  settle(opId: string, action: OutboxAction, now: number, version?: number): Promise<void>;
  cursor(bucket: string): Promise<string | null>;
  /** Applies a pulled page and stores its cursor in one local transaction. */
  applyPage(bucket: string, page: SyncPullResponseDTO): Promise<void>;
  /** Forgets a bucket's rows and cursor, before a fresh snapshot. */
  resetBucket(bucket: string): Promise<void>;
  counts(): Promise<OutboxCounts>;
}

export interface OutboxCounts {
  pending: number;
  conflict: number;
  needsAttention: number;
  deadLetter: number;
  oldestPendingAt: number | null;
}

export interface SyncPushContext {
  deviceId: string;
  environment: EnvironmentKind;
  branchPublicId?: string;
}

/** Thrown by a transport for a failed request; `status` 0 means no response (offline, timeout). */
export interface TransportFailure {
  status: number;
  code?: string;
  message: string;
}

export interface SyncTransport {
  push(ops: SyncOpV2DTO[], context: SyncPushContext): Promise<SyncPushResultV2DTO[]>;
  pull(bucket: string, after: string | null, limit: number, deviceId: string): Promise<SyncPullResponseDTO>;
}

export interface SyncEngineOptions {
  store: SyncStore;
  transport: SyncTransport;
  context: SyncPushContext;
  buckets: string[];
  now?: () => number;
  random?: () => number;
  batchSize?: number;
  pageSize?: number;
}

export type SyncEngineState = "idle" | "syncing" | "offline" | "attention" | "error";

export interface SyncRunSummary {
  state: SyncEngineState;
  pushed: number;
  pulled: number;
  counts: OutboxCounts;
  /** Set when the session is no longer valid (401/403): the app must sign in again; nothing is discarded. */
  authRequired: boolean;
  finishedAt: number;
}
