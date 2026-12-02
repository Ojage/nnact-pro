// Sync protocol v2 bucket pulls (docs/adr/0060-sync-protocol-v2.md).
//
// A pull walks one bucket in two phases. The snapshot phase pages through the
// rows the bucket holds today; the change phase walks the trigger-fed
// sync_changes feed. Cursors order changes by (writing transaction, seq) and
// only read transactions older than every transaction still running, so a
// slow commit can never be skipped. The client applies a page and commits the
// returned cursor in one local transaction, which makes pulls resumable.
import { sql, type SQL } from "drizzle-orm";
import type { Database } from "@nnact/db";
import { encodeSyncCursor } from "@nnact/shared";
import type { SyncCursor, SyncOpTable, SyncPullChangeDTO, SyncPullResponseDTO } from "@nnact/shared";
import { executeRows } from "./executor.js";
import { camelRow } from "./rows.js";
import type { ChangeRow, PullInput, ResolvedBucket } from "./pull.types.js";
export type { PullInput, ResolvedBucket } from "./pull.types.js";

/** Raised when a client's cursor points before the retained change feed. It must start a new snapshot. */
export class CursorExpiredError extends Error {
  constructor() {
    super("sync cursor expired; start a new snapshot");
  }
}

const BRANCH_TABLES: SyncOpTable[] = ["customers", "jobs", "appointments", "line_items", "estimates", "invoices", "payments"];
const TECH_TABLES: SyncOpTable[] = ["customers", "jobs", "appointments", "line_items"];
/** Completed and canceled jobs stay on a technician's device this long after their last change. */
const TECH_HISTORY_DAYS = 30;

function tablesFor(bucket: ResolvedBucket): SyncOpTable[] {
  return bucket.kind === "branch" ? BRANCH_TABLES : TECH_TABLES;
}

function techJobs(orgId: string, userId: string): SQL {
  return sql`SELECT j.id FROM jobs j WHERE j.org_id = ${orgId} AND j.assigned_to = ${userId}
    AND (j.status NOT IN ('completed', 'canceled') OR j.updated_at > now() - make_interval(days => ${TECH_HISTORY_DAYS}))`;
}

function branchJobs(orgId: string, branchId: string): SQL {
  return sql`SELECT j.id FROM jobs j WHERE j.org_id = ${orgId} AND j.branch_id = ${branchId}`;
}

/** The rows of `table` (aliased t) that belong to the bucket. */
function membership(table: SyncOpTable, orgId: string, bucket: ResolvedBucket): SQL {
  const jobsInBucket = bucket.kind === "branch" ? branchJobs(orgId, bucket.branchId) : techJobs(orgId, bucket.userId);
  switch (table) {
    case "jobs":
      return sql`t.id IN (${jobsInBucket})`;
    case "customers":
      return bucket.kind === "branch"
        ? sql`(EXISTS (SELECT 1 FROM jobs cj WHERE cj.customer_id = t.id AND cj.org_id = ${orgId} AND cj.branch_id = ${bucket.branchId})
            OR NOT EXISTS (SELECT 1 FROM jobs cj WHERE cj.customer_id = t.id))`
        : sql`EXISTS (SELECT 1 FROM jobs cj WHERE cj.customer_id = t.id AND cj.id IN (${jobsInBucket}))`;
    case "payments":
      return sql`t.invoice_id IN (SELECT i.id FROM invoices i WHERE i.org_id = ${orgId} AND i.job_id IN (${jobsInBucket}))`;
    default:
      return sql`t.job_id IN (${jobsInBucket})`;
  }
}

async function currentXmin(database: Database): Promise<number> {
  const [row] = await executeRows(database, sql`SELECT (pg_snapshot_xmin(pg_current_snapshot())::text)::bigint AS xmin`);
  return Number(row?.xmin ?? 0);
}

async function prunedBefore(database: Database): Promise<number> {
  const [row] = await executeRows(database, sql`SELECT pruned_before_tx FROM sync_retention WHERE id = 1`);
  return Number(row?.pruned_before_tx ?? 0);
}

async function loadMembers(
  database: Database,
  table: SyncOpTable,
  orgId: string,
  bucket: ResolvedBucket,
  ids: string[],
): Promise<Map<string, Record<string, unknown>>> {
  const found = new Map<string, Record<string, unknown>>();
  if (!ids.length) return found;
  const idList = sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `);
  const rows = await executeRows(
    database,
    sql`SELECT t.* FROM ${sql.identifier(table)} t WHERE t.org_id = ${orgId} AND t.id IN (${idList}) AND ${membership(table, orgId, bucket)}`,
  );
  for (const row of rows) found.set(String(row.id), camelRow(row));
  return found;
}

async function snapshotPage(database: Database, input: PullInput, cursor: Extract<SyncCursor, { mode: "snapshot" }>): Promise<SyncPullResponseDTO> {
  const tables = tablesFor(input.bucket);
  const table = tables[cursor.tableIndex];
  const base = { protocolVersion: 2 as const, bucket: input.bucket.label, environment: input.environment, mode: "snapshot" as const };
  if (!table) {
    // Every table is done: hand over to the change feed from the snapshot's watermark.
    if (cursor.watermark < (await prunedBefore(database))) throw new CursorExpiredError();
    return { ...base, changes: [], cursor: encodeSyncCursor({ mode: "changes", tx: Math.max(0, cursor.watermark - 1), seq: Number.MAX_SAFE_INTEGER }), hasMore: true };
  }
  const after = cursor.afterId ? sql`AND t.id > ${cursor.afterId}::uuid` : sql``;
  const rows = await executeRows(
    database,
    sql`SELECT t.* FROM ${sql.identifier(table)} t WHERE t.org_id = ${input.orgId} AND ${membership(table, input.orgId, input.bucket)} ${after} ORDER BY t.id LIMIT ${input.limit}`,
  );
  const changes: SyncPullChangeDTO[] = rows.map((raw) => {
    const row = camelRow(raw);
    return { table, entityId: String(row.id), op: "upsert", version: typeof row.version === "number" ? row.version : null, row };
  });
  const next: SyncCursor =
    rows.length < input.limit
      ? { mode: "snapshot", watermark: cursor.watermark, tableIndex: cursor.tableIndex + 1, afterId: null }
      : { mode: "snapshot", watermark: cursor.watermark, tableIndex: cursor.tableIndex, afterId: String(rows[rows.length - 1]!.id) };
  return { ...base, changes, cursor: encodeSyncCursor(next), hasMore: true };
}

function candidateFilter(input: PullInput): SQL {
  const bucket = input.bucket;
  if (bucket.kind === "branch") return sql`(c.branch_id = ${bucket.branchId} OR c.table_name = 'customers')`;
  const branches = bucket.branchIds.length ? sql.join(bucket.branchIds.map((id) => sql`${id}::uuid`), sql`, `) : sql`NULL`;
  return sql`((c.table_name = 'jobs' AND ${bucket.userId}::uuid = ANY(c.assignees))
    OR c.table_name = 'customers'
    OR (c.table_name IN ('appointments', 'line_items') AND c.branch_id IN (${branches})))`;
}

async function changesPage(database: Database, input: PullInput, cursor: Extract<SyncCursor, { mode: "changes" }>): Promise<SyncPullResponseDTO> {
  const pruned = await prunedBefore(database);
  if (pruned > 0 && cursor.tx + 1 < pruned) throw new CursorExpiredError();
  const tables = tablesFor(input.bucket);
  const tableList = sql.join(tables.map((name) => sql`${name}`), sql`, `);
  const raw = await executeRows(
    database,
    sql`SELECT c.seq, c.tx_id, c.table_name, c.entity_id, c.op, c.version FROM sync_changes c
      WHERE c.org_id = ${input.orgId}
        AND (c.tx_id, c.seq) > (${cursor.tx}::bigint, ${cursor.seq}::bigint)
        AND c.tx_id < (pg_snapshot_xmin(pg_current_snapshot())::text)::bigint
        AND c.table_name IN (${tableList})
        AND ${candidateFilter(input)}
      ORDER BY c.tx_id, c.seq
      LIMIT ${input.limit}`,
  );
  const feed: ChangeRow[] = raw.map((row) => ({
    seq: Number(row.seq),
    txId: Number(row.tx_id),
    tableName: String(row.table_name),
    entityId: String(row.entity_id),
    op: row.op === "delete" ? "delete" : "upsert",
    version: row.version === null || row.version === undefined ? null : Number(row.version),
  }));
  const last = feed[feed.length - 1];
  const nextCursor = last ? { mode: "changes" as const, tx: last.txId, seq: last.seq } : cursor;

  // Keep the latest change per record, in feed order.
  const latest = new Map<string, ChangeRow>();
  for (const change of feed) {
    const key = `${change.tableName}:${change.entityId}`;
    latest.delete(key);
    latest.set(key, change);
  }

  const wanted = new Map<SyncOpTable, string[]>();
  for (const change of latest.values()) {
    if (change.op !== "upsert") continue;
    const table = change.tableName as SyncOpTable;
    wanted.set(table, [...(wanted.get(table) ?? []), change.entityId]);
  }
  const rows = new Map<string, Record<string, unknown>>();
  for (const [table, ids] of wanted) {
    for (const [id, row] of await loadMembers(database, table, input.orgId, input.bucket, ids)) rows.set(`${table}:${id}`, row);
  }

  const out: SyncPullChangeDTO[] = [];
  const sent = new Set<string>();
  const push = (change: SyncPullChangeDTO) => {
    const key = `${change.table}:${change.entityId}`;
    if (sent.has(key)) return;
    sent.add(key);
    out.push(change);
  };
  const deliveredJobs: string[] = [];
  for (const change of latest.values()) {
    const key = `${change.tableName}:${change.entityId}`;
    if (change.op === "delete") {
      push({ table: change.tableName, entityId: change.entityId, op: "delete", version: null, reason: "deleted" });
      continue;
    }
    const row = rows.get(key);
    if (row) {
      push({ table: change.tableName, entityId: change.entityId, op: "upsert", version: typeof row.version === "number" ? row.version : null, row });
      if (change.tableName === "jobs") deliveredJobs.push(change.entityId);
    } else if (change.tableName === "jobs") {
      // The job exists but left this bucket (reassigned or moved): the device must drop it.
      push({ table: "jobs", entityId: change.entityId, op: "delete", version: null, reason: "out_of_scope" });
    }
  }

  // A job that just entered a technician's route brings its customer and linked records.
  if (input.bucket.kind === "tech" && deliveredJobs.length) {
    const jobIds = sql.join(deliveredJobs.map((id) => sql`${id}::uuid`), sql`, `);
    const linked: Array<[SyncOpTable, SQL]> = [
      ["customers", sql`SELECT t.* FROM customers t WHERE t.org_id = ${input.orgId} AND t.id IN (SELECT customer_id FROM jobs WHERE id IN (${jobIds}))`],
      ["appointments", sql`SELECT t.* FROM appointments t WHERE t.org_id = ${input.orgId} AND t.job_id IN (${jobIds})`],
      ["line_items", sql`SELECT t.* FROM line_items t WHERE t.org_id = ${input.orgId} AND t.job_id IN (${jobIds})`],
    ];
    for (const [table, query] of linked) {
      for (const raw of await executeRows(database, query)) {
        const row = camelRow(raw);
        push({ table, entityId: String(row.id), op: "upsert", version: typeof row.version === "number" ? row.version : null, row });
      }
    }
  }

  const order = new Map(tables.map((name, index) => [name as string, index]));
  out.sort((a, b) => (order.get(a.table) ?? 99) - (order.get(b.table) ?? 99));
  return {
    protocolVersion: 2,
    bucket: input.bucket.label,
    environment: input.environment,
    mode: "changes",
    changes: out,
    cursor: encodeSyncCursor(nextCursor),
    hasMore: feed.length === input.limit,
  };
}

/** One page of a bucket. A null cursor starts a fresh snapshot. */
export async function pullBucket(database: Database, input: PullInput): Promise<SyncPullResponseDTO> {
  const cursor = input.after ?? { mode: "snapshot" as const, watermark: await currentXmin(database), tableIndex: 0, afterId: null };
  return cursor.mode === "snapshot" ? snapshotPage(database, input, cursor) : changesPage(database, input, cursor);
}

/** Drops change-feed rows older than `days` and records how far the feed was pruned. */
export async function pruneSyncChanges(database: Database, days: number): Promise<number> {
  return database.transaction(async (tx) => {
    const [row] = await executeRows(
      tx,
      sql`WITH gone AS (DELETE FROM sync_changes WHERE changed_at < now() - make_interval(days => ${days}) RETURNING tx_id)
        SELECT count(*)::int AS removed, coalesce(max(tx_id), 0) AS max_tx FROM gone`,
    );
    const removed = Number(row?.removed ?? 0);
    const maxTx = Number(row?.max_tx ?? 0);
    if (removed > 0) {
      await tx.execute(sql`UPDATE sync_retention SET pruned_before_tx = GREATEST(pruned_before_tx, ${maxTx + 1}), pruned_at = now() WHERE id = 1`);
    }
    return removed;
  });
}
