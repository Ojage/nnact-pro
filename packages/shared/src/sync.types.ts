import type { SyncOpDTO, SyncResolvedScopeDTO } from "./index.types.js";

/** Runtime environment of an organization: real business or the persistent sandbox. */
export type EnvironmentKind = "production" | "sandbox";

/**
 * Sync protocol v2 push outcome. Each op gets exactly one.
 *  - accepted     applied now; `version` is the new row version.
 *  - duplicate    the opId was accepted before; the original result is echoed.
 *  - conflict     stale baseVersion or unsafe transition; a review item exists.
 *  - rejected     fails validation or permission; keep the local record and show it.
 *  - deferred     valid but waits for another op (dependsOn) or a transient fault; retry.
 */
export type SyncOpStatus = "accepted" | "duplicate" | "conflict" | "rejected" | "deferred";

/** A v2 operation: the v1 envelope plus provenance. Provenance is a hint, never authority. */
export interface SyncOpV2DTO extends SyncOpDTO {
  deviceId?: string;
  businessDate?: string;
  /** Hybrid logical clock string, for display ordering only. */
  hlc?: string;
  /** opIds that must be accepted before this one. */
  dependsOn?: string[];
}

export interface SyncConflictInfoDTO {
  currentVersion: number;
  /** The open review item the server created for this op. */
  conflictId?: string;
  reason?: SyncConflictReason;
  conflictingFields?: string[];
}

export type SyncConflictReason = "stale_version" | "invalid_transition" | "reassigned";

export interface SyncPushResultV2DTO {
  opId: string;
  ok: boolean;
  status: SyncOpStatus;
  version?: number;
  conflict?: SyncConflictInfoDTO;
  error?: { kind: "validation" | "retryable" | "fatal" | "unknown"; message: string };
  scope?: SyncResolvedScopeDTO;
}

/** A pull bucket the server computes per device. */
export type SyncBucket =
  | { kind: "branch"; branchPublicId: string }
  | { kind: "tech"; userId: string };

/** Opaque pull cursor. Snapshot cursors walk existing rows; change cursors walk the change feed. */
export type SyncCursor =
  | { mode: "snapshot"; watermark: number; tableIndex: number; afterId: string | null }
  | { mode: "changes"; tx: number; seq: number };

export interface SyncPullChangeDTO {
  table: string;
  entityId: string;
  op: "upsert" | "delete";
  version: number | null;
  /** Present for upserts: the authorized row, camelCase keys. */
  row?: Record<string, unknown>;
  /** Why a delete was sent: the row was deleted, or it left this bucket (for example, reassigned). */
  reason?: "deleted" | "out_of_scope";
}

export interface SyncPullResponseDTO {
  protocolVersion: 2;
  bucket: string;
  environment: EnvironmentKind;
  mode: "snapshot" | "changes";
  changes: SyncPullChangeDTO[];
  /** Pass back as `after` on the next pull. Commit it only after the page is applied locally. */
  cursor: string;
  hasMore: boolean;
}

/** What a client does with one outbox entry after a push result. */
export type OutboxAction =
  | { action: "synced" }
  | { action: "retry"; delayMs: number }
  | { action: "conflict"; conflictId: string | null }
  | { action: "needs_attention"; message: string }
  | { action: "dead_letter"; message: string };

/** The states a user sees for a piece of local work. */
export type LocalSyncState =
  | "saved_locally"
  | "waiting_to_sync"
  | "syncing"
  | "synced"
  | "sync_failed"
  | "conflict";

export interface SyncConflictReviewDTO {
  id: string;
  opId: string;
  table: string;
  entityId: string;
  opType: string;
  reason: SyncConflictReason;
  baseVersion: number | null;
  currentVersion: number | null;
  clientPayload: Record<string, unknown>;
  serverRow: Record<string, unknown> | null;
  conflictingFields: string[];
  status: "open" | "resolved" | "dismissed";
  resolution: "keep_server" | "apply_client" | null;
  actorId: string | null;
  deviceId: string | null;
  branchId: string | null;
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
}

export interface SyncDeviceHealthDTO {
  deviceId: string;
  platform?: string;
  appVersion?: string;
  pendingOps: number;
  oldestPendingAt?: string | null;
  deadLetterOps: number;
  conflictOps: number;
  lastPushAt?: string | null;
  lastPullAt?: string | null;
}
