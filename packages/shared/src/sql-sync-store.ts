// Durable SyncStore on SQLite: the technician app's expo-sqlite database and
// the desktop shell's. Writes are transactional, the schema is versioned
// with PRAGMA user_version and migrated in one transaction at open, and a
// pulled page and its cursor commit together, so a crash mid-sync resumes
// from the last applied page.
import type { OutboxCounts, OutboxEntry, SyncStore } from "./sync-engine.types.js";
import type { OutboxAction, SyncOpV2DTO, SyncPullResponseDTO } from "./sync.types.js";
import type { LocalRowRecord, OutboxRecord, SqlClient } from "./sql-sync-store.types.js";
export type { LocalRowRecord, OutboxRecord, SqlClient, SqlParam } from "./sql-sync-store.types.js";

/** Ordered schema steps. Append only; never edit a shipped step. */
const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS sync_outbox (
     op_id TEXT PRIMARY KEY NOT NULL,
     op_json TEXT NOT NULL,
     attempts INTEGER NOT NULL DEFAULT 0,
     next_attempt_at INTEGER NOT NULL,
     state TEXT NOT NULL DEFAULT 'pending',
     last_error TEXT,
     conflict_id TEXT,
     created_at INTEGER NOT NULL
   );
   CREATE INDEX IF NOT EXISTS sync_outbox_due ON sync_outbox (state, next_attempt_at, created_at);
   CREATE TABLE IF NOT EXISTS sync_rows (
     tbl TEXT NOT NULL,
     id TEXT NOT NULL,
     version INTEGER,
     row_json TEXT NOT NULL,
     PRIMARY KEY (tbl, id)
   );
   CREATE TABLE IF NOT EXISTS sync_row_buckets (
     bucket TEXT NOT NULL,
     tbl TEXT NOT NULL,
     id TEXT NOT NULL,
     PRIMARY KEY (bucket, tbl, id)
   );
   CREATE TABLE IF NOT EXISTS sync_cursors (
     bucket TEXT PRIMARY KEY NOT NULL,
     cursor TEXT NOT NULL,
     updated_at INTEGER NOT NULL
   );`,
];

export const SQL_SYNC_SCHEMA_VERSION = MIGRATIONS.length;

/** Brings the local schema up to date in one transaction. Returns the version reached. */
export async function migrateSqlSyncStore(db: SqlClient): Promise<number> {
  const [row] = await db.getAllAsync<{ user_version: number }>("PRAGMA user_version", []);
  const from = Number(row?.user_version ?? 0);
  if (from >= MIGRATIONS.length) return from;
  await db.withTransactionAsync(async () => {
    for (let step = from; step < MIGRATIONS.length; step++) await db.execAsync(MIGRATIONS[step]!);
    await db.execAsync(`PRAGMA user_version = ${MIGRATIONS.length}`);
  });
  return MIGRATIONS.length;
}

function toEntry(record: OutboxRecord): OutboxEntry {
  return {
    op: JSON.parse(record.op_json) as SyncOpV2DTO,
    attempts: Number(record.attempts),
    nextAttemptAt: Number(record.next_attempt_at),
    state: record.state,
    lastError: record.last_error,
    conflictId: record.conflict_id,
    createdAt: Number(record.created_at),
  };
}

export class SqlSyncStore implements SyncStore {
  private readonly db: SqlClient;

  constructor(db: SqlClient) {
    this.db = db;
  }

  async enqueue(op: SyncOpV2DTO, now: number): Promise<void> {
    await this.db.runAsync(
      "INSERT OR IGNORE INTO sync_outbox (op_id, op_json, attempts, next_attempt_at, state, created_at) VALUES (?, ?, 0, ?, 'pending', ?)",
      [op.opId, JSON.stringify(op), now, now],
    );
  }

  async due(now: number, limit: number): Promise<OutboxEntry[]> {
    const rows = await this.db.getAllAsync<OutboxRecord>(
      "SELECT * FROM sync_outbox WHERE state = 'pending' AND next_attempt_at <= ? ORDER BY created_at, op_id LIMIT ?",
      [now, limit],
    );
    return rows.map(toEntry);
  }

  async settle(opId: string, action: OutboxAction, now: number): Promise<void> {
    switch (action.action) {
      case "synced":
        await this.db.runAsync("DELETE FROM sync_outbox WHERE op_id = ?", [opId]);
        return;
      case "retry":
        await this.db.runAsync("UPDATE sync_outbox SET attempts = attempts + 1, next_attempt_at = ? WHERE op_id = ?", [now + action.delayMs, opId]);
        return;
      case "conflict":
        await this.db.runAsync("UPDATE sync_outbox SET attempts = attempts + 1, state = 'conflict', conflict_id = ? WHERE op_id = ?", [action.conflictId, opId]);
        return;
      case "needs_attention":
      case "dead_letter":
        await this.db.runAsync("UPDATE sync_outbox SET attempts = attempts + 1, state = ?, last_error = ? WHERE op_id = ?", [action.action, action.message, opId]);
        return;
    }
  }

  async cursor(bucket: string): Promise<string | null> {
    const [row] = await this.db.getAllAsync<{ cursor: string }>("SELECT cursor FROM sync_cursors WHERE bucket = ?", [bucket]);
    return row?.cursor ?? null;
  }

  async applyPage(bucket: string, page: SyncPullResponseDTO): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      for (const change of page.changes) {
        if (change.op === "delete") {
          await this.db.runAsync("DELETE FROM sync_rows WHERE tbl = ? AND id = ?", [change.table, change.entityId]);
          await this.db.runAsync("DELETE FROM sync_row_buckets WHERE tbl = ? AND id = ?", [change.table, change.entityId]);
          continue;
        }
        if (!change.row) continue;
        // Never move a row backwards: an older version can arrive when a snapshot and the feed overlap.
        await this.db.runAsync(
          `INSERT INTO sync_rows (tbl, id, version, row_json) VALUES (?, ?, ?, ?)
           ON CONFLICT (tbl, id) DO UPDATE SET version = excluded.version, row_json = excluded.row_json
           WHERE coalesce(sync_rows.version, 0) <= coalesce(excluded.version, 0)`,
          [change.table, change.entityId, change.version, JSON.stringify(change.row)],
        );
        await this.db.runAsync("INSERT OR IGNORE INTO sync_row_buckets (bucket, tbl, id) VALUES (?, ?, ?)", [bucket, change.table, change.entityId]);
      }
      await this.db.runAsync(
        "INSERT INTO sync_cursors (bucket, cursor, updated_at) VALUES (?, ?, ?) ON CONFLICT (bucket) DO UPDATE SET cursor = excluded.cursor, updated_at = excluded.updated_at",
        [bucket, page.cursor, Date.now()],
      );
    });
  }

  async resetBucket(bucket: string): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(
        `DELETE FROM sync_rows WHERE EXISTS (
           SELECT 1 FROM sync_row_buckets b WHERE b.bucket = ? AND b.tbl = sync_rows.tbl AND b.id = sync_rows.id)
         AND NOT EXISTS (
           SELECT 1 FROM sync_row_buckets o WHERE o.bucket <> ? AND o.tbl = sync_rows.tbl AND o.id = sync_rows.id)`,
        [bucket, bucket],
      );
      await this.db.runAsync("DELETE FROM sync_row_buckets WHERE bucket = ?", [bucket]);
      await this.db.runAsync("DELETE FROM sync_cursors WHERE bucket = ?", [bucket]);
    });
  }

  async counts(): Promise<OutboxCounts> {
    const rows = await this.db.getAllAsync<{ state: string; n: number; oldest: number | null }>(
      "SELECT state, count(*) AS n, min(created_at) AS oldest FROM sync_outbox GROUP BY state",
      [],
    );
    const by = new Map(rows.map((row) => [row.state, row]));
    return {
      pending: Number(by.get("pending")?.n ?? 0),
      conflict: Number(by.get("conflict")?.n ?? 0),
      needsAttention: Number(by.get("needs_attention")?.n ?? 0),
      deadLetter: Number(by.get("dead_letter")?.n ?? 0),
      oldestPendingAt: by.get("pending")?.oldest ?? null,
    };
  }

  /** Synced rows of one table, for the offline repositories that screens read. */
  async rows(table: string): Promise<Array<Record<string, unknown>>> {
    const rows = await this.db.getAllAsync<LocalRowRecord>("SELECT id, version, row_json FROM sync_rows WHERE tbl = ? ORDER BY id", [table]);
    return rows.map((row) => JSON.parse(row.row_json) as Record<string, unknown>);
  }

  /** Outbox entries a person must look at: conflicts, rejections, dead letters. */
  async attention(): Promise<OutboxEntry[]> {
    const rows = await this.db.getAllAsync<OutboxRecord>("SELECT * FROM sync_outbox WHERE state <> 'pending' ORDER BY created_at", []);
    return rows.map(toEntry);
  }

  /** Puts an entry a person reviewed back in the queue (for example, after the conflict was resolved). */
  async retry(opId: string, now: number): Promise<void> {
    await this.db.runAsync("UPDATE sync_outbox SET state = 'pending', next_attempt_at = ?, last_error = NULL WHERE op_id = ?", [now, opId]);
  }

  /** Wipes everything this store holds: on sign-out, revocation or device removal. */
  async wipe(): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      for (const table of ["sync_outbox", "sync_rows", "sync_row_buckets", "sync_cursors"]) {
        await this.db.runAsync(`DELETE FROM ${table}`, []);
      }
    });
  }
}
