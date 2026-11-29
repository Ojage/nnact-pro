// Sync protocol v2: pure helpers shared by the API and every offline client
// (technician app, web/desktop console). No I/O here, so the same rules run on
// the server and on devices. See docs/adr/0060-sync-protocol-v2.md.
import type {
  LocalSyncState,
  OutboxAction,
  SyncBucket,
  SyncCursor,
  SyncPushResultV2DTO,
} from "./sync.types.js";
export type {
  EnvironmentKind,
  LocalSyncState,
  OutboxAction,
  SyncBucket,
  SyncConflictInfoDTO,
  SyncConflictReason,
  SyncConflictReviewDTO,
  SyncCursor,
  SyncDeviceHealthDTO,
  SyncOpStatus,
  SyncOpV2DTO,
  SyncPullChangeDTO,
  SyncPullResponseDTO,
  SyncPushResultV2DTO,
} from "./sync.types.js";

export const SYNC_PROTOCOL_VERSION = 2;

export const SYNC_POLICY = {
  /** Push batch cap, unchanged from v1. */
  maxBatchOps: 500,
  pullPageDefault: 200,
  pullPageMax: 1000,
  /** Retry backoff: exponential with full jitter. */
  retryBaseMs: 2_000,
  retryMaxMs: 15 * 60 * 1_000,
  /** After this many failed attempts a retryable op moves to the dead-letter list for a person to review. */
  deadLetterAfterAttempts: 12,
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** `branch:<publicId>` or `tech:<userId>`. Anything else is not a bucket. */
export function parseSyncBucket(raw: string): SyncBucket | null {
  const [kind, value, ...rest] = raw.trim().split(":");
  if (rest.length || !value) return null;
  if (kind === "branch" && PUBLIC_ID.test(value)) return { kind: "branch", branchPublicId: value };
  if (kind === "tech" && UUID.test(value)) return { kind: "tech", userId: value.toLowerCase() };
  return null;
}

export function formatSyncBucket(bucket: SyncBucket): string {
  return bucket.kind === "branch" ? `branch:${bucket.branchPublicId}` : `tech:${bucket.userId}`;
}

const SAFE_INT = /^(0|[1-9][0-9]{0,15})$/;

export function encodeSyncCursor(cursor: SyncCursor): string {
  if (cursor.mode === "snapshot") {
    return `s.${cursor.watermark}.${cursor.tableIndex}.${cursor.afterId ?? "-"}`;
  }
  return `c.${cursor.tx}.${cursor.seq}`;
}

/** Decodes a cursor from a client. Returns null for anything malformed. */
export function decodeSyncCursor(raw: string | null | undefined): SyncCursor | null {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts[0] === "c" && parts.length === 3 && SAFE_INT.test(parts[1]!) && SAFE_INT.test(parts[2]!)) {
    return { mode: "changes", tx: Number(parts[1]), seq: Number(parts[2]) };
  }
  if (parts[0] === "s" && parts.length === 4 && SAFE_INT.test(parts[1]!) && SAFE_INT.test(parts[2]!)) {
    const afterId = parts[3] === "-" ? null : parts[3]!;
    if (afterId !== null && !UUID.test(afterId)) return null;
    return { mode: "snapshot", watermark: Number(parts[1]), tableIndex: Number(parts[2]), afterId };
  }
  return null;
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a instanceof Date) a = a.toISOString();
  if (b instanceof Date) b = b.toISOString();
  if (a === undefined) a = null;
  if (b === undefined) b = null;
  if (typeof a === "string" && typeof b === "string") {
    const da = Date.parse(a);
    const db = Date.parse(b);
    if (/^\d{4}-\d{2}-\d{2}T/.test(a) && /^\d{4}-\d{2}-\d{2}T/.test(b) && !Number.isNaN(da) && !Number.isNaN(db)) {
      return da === db;
    }
  }
  if (a !== null && b !== null && typeof a === "object" && typeof b === "object") {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return a === b;
}

/**
 * Fields a client wants to change whose server value differs from what the
 * client is writing. These are the fields a person must decide on.
 */
export function conflictingFields(
  clientPayload: Record<string, unknown>,
  serverRow: Record<string, unknown> | null,
): string[] {
  if (!serverRow) return Object.keys(clientPayload).sort();
  return Object.keys(clientPayload)
    .filter((key) => !sameValue(clientPayload[key], serverRow[key]))
    .sort();
}

/** Exponential backoff with full jitter (AWS architecture blog), capped. */
export function syncBackoffMs(attempt: number, random: () => number = Math.random): number {
  const exp = Math.min(SYNC_POLICY.retryMaxMs, SYNC_POLICY.retryBaseMs * 2 ** Math.max(0, attempt - 1));
  return Math.max(250, Math.floor(random() * exp));
}

/**
 * Decides what an offline client does with an outbox entry after the server
 * answered. `attempts` counts this attempt. Nothing is ever silently dropped:
 * rejections and exhausted retries go to a list a person reviews.
 */
export function decideOutboxAction(
  result: Pick<SyncPushResultV2DTO, "status" | "error" | "conflict">,
  attempts: number,
  random: () => number = Math.random,
): OutboxAction {
  switch (result.status) {
    case "accepted":
    case "duplicate":
      return { action: "synced" };
    case "conflict":
      return { action: "conflict", conflictId: result.conflict?.conflictId ?? null };
    case "rejected":
      return { action: "needs_attention", message: result.error?.message ?? "The server did not accept this change." };
    case "deferred":
    default:
      if (attempts >= SYNC_POLICY.deadLetterAfterAttempts) {
        return { action: "dead_letter", message: result.error?.message ?? "This change could not be sent after many attempts." };
      }
      return { action: "retry", delayMs: syncBackoffMs(attempts, random) };
  }
}

/** Retry decision for a transport failure (no per-op result: offline, timeout, 5xx). */
export function decideTransportFailure(attempts: number, random: () => number = Math.random): OutboxAction {
  return decideOutboxAction({ status: "deferred" }, attempts, random);
}

export const LOCAL_SYNC_STATE_LABELS: Record<LocalSyncState, { en: string; fr: string }> = {
  saved_locally: { en: "Saved on this device", fr: "Enregistré sur cet appareil" },
  waiting_to_sync: { en: "Waiting to sync", fr: "En attente de synchronisation" },
  syncing: { en: "Syncing", fr: "Synchronisation en cours" },
  synced: { en: "Synced", fr: "Synchronisé" },
  sync_failed: { en: "Sync failed: needs attention", fr: "Échec de synchronisation : à vérifier" },
  conflict: { en: "Conflict: needs a decision", fr: "Conflit : décision requise" },
};
