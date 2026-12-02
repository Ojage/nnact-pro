import { sql } from "drizzle-orm";
import type { SyncOpTable } from "@nnact/shared";
import { executeRows } from "./executor.js";
import type { Tx } from "./executor.types.js";

/** Columns that never leave the server, even to an authorized device. */
const PRIVATE_COLUMNS = new Set(["tracking_token_hash", "password_hash"]);

const camel = (name: string) => name.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** A raw Postgres row as a camelCase record, without private columns. */
export function camelRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (PRIVATE_COLUMNS.has(key)) continue;
    out[camel(key)] = value instanceof Date ? value.toISOString() : value;
  }
  return out;
}

/** The current row of a syncable table in this organization, or null. */
export async function loadRow(
  tx: Tx,
  table: SyncOpTable,
  id: string,
  orgId: string,
): Promise<Record<string, unknown> | null> {
  const rows = await executeRows(
    tx,
    sql`SELECT * FROM ${sql.identifier(table)} WHERE id = ${id} AND org_id = ${orgId} LIMIT 1`,
  );
  return rows[0] ? camelRow(rows[0]) : null;
}
