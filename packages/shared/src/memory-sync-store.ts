// Reference SyncStore held in memory. It is the executable specification the
// durable stores (expo-sqlite, IndexedDB) follow, and the store the engine's
// tests use. It is not durable: never use it to hold a user's work.
import type { OutboxCounts, OutboxEntry, SyncStore } from "./sync-engine.types.js";
import type { OutboxAction, SyncOpV2DTO, SyncPullResponseDTO } from "./sync.types.js";

export class MemorySyncStore implements SyncStore {
  readonly outbox = new Map<string, OutboxEntry>();
  readonly rows = new Map<string, Map<string, Record<string, unknown>>>();
  readonly cursors = new Map<string, string>();
  /** Which bucket delivered which record, so a reset forgets only that bucket. */
  private readonly owners = new Map<string, Set<string>>();

  async enqueue(op: SyncOpV2DTO, now: number): Promise<void> {
    if (this.outbox.has(op.opId)) return;
    this.outbox.set(op.opId, { op, attempts: 0, nextAttemptAt: now, state: "pending", lastError: null, conflictId: null, createdAt: now });
  }

  async due(now: number, limit: number): Promise<OutboxEntry[]> {
    return [...this.outbox.values()]
      .filter((entry) => entry.state === "pending" && entry.nextAttemptAt <= now)
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(0, limit);
  }

  async settle(opId: string, action: OutboxAction, now: number): Promise<void> {
    const entry = this.outbox.get(opId);
    if (!entry) return;
    switch (action.action) {
      case "synced":
        this.outbox.delete(opId);
        return;
      case "retry":
        Object.assign(entry, { attempts: entry.attempts + 1, nextAttemptAt: now + action.delayMs });
        return;
      case "conflict":
        Object.assign(entry, { attempts: entry.attempts + 1, state: "conflict", conflictId: action.conflictId });
        return;
      case "needs_attention":
        Object.assign(entry, { attempts: entry.attempts + 1, state: "needs_attention", lastError: action.message });
        return;
      case "dead_letter":
        Object.assign(entry, { attempts: entry.attempts + 1, state: "dead_letter", lastError: action.message });
        return;
    }
  }

  async cursor(bucket: string): Promise<string | null> {
    return this.cursors.get(bucket) ?? null;
  }

  async applyPage(bucket: string, page: SyncPullResponseDTO): Promise<void> {
    const owned = this.owners.get(bucket) ?? new Set<string>();
    for (const change of page.changes) {
      const table = this.rows.get(change.table) ?? new Map<string, Record<string, unknown>>();
      this.rows.set(change.table, table);
      const key = `${change.table}:${change.entityId}`;
      if (change.op === "delete") {
        table.delete(change.entityId);
        owned.delete(key);
        continue;
      }
      const local = table.get(change.entityId);
      const localVersion = typeof local?.version === "number" ? local.version : 0;
      if (change.row && (change.version ?? 0) >= localVersion) table.set(change.entityId, change.row);
      owned.add(key);
    }
    this.owners.set(bucket, owned);
    this.cursors.set(bucket, page.cursor);
  }

  async resetBucket(bucket: string): Promise<void> {
    for (const key of this.owners.get(bucket) ?? []) {
      const [table, id] = key.split(":");
      this.rows.get(table!)?.delete(id!);
    }
    this.owners.delete(bucket);
    this.cursors.delete(bucket);
  }

  async counts(): Promise<OutboxCounts> {
    const entries = [...this.outbox.values()];
    const pending = entries.filter((entry) => entry.state === "pending");
    return {
      pending: pending.length,
      conflict: entries.filter((entry) => entry.state === "conflict").length,
      needsAttention: entries.filter((entry) => entry.state === "needs_attention").length,
      deadLetter: entries.filter((entry) => entry.state === "dead_letter").length,
      oldestPendingAt: pending.length ? Math.min(...pending.map((entry) => entry.createdAt)) : null,
    };
  }
}
