import type { SQL } from "drizzle-orm";
import type { Queryable } from "@nnact/db";

/** Rows of a raw query; postgres-js returns an array, other drivers `{ rows }`. */
export async function executeSql(database: Queryable, query: SQL): Promise<Array<Record<string, unknown>>> {
  const result: unknown = await database.execute(query);
  if (Array.isArray(result)) return result as Array<Record<string, unknown>>;
  if (result && typeof result === "object" && "rows" in result && Array.isArray(result.rows)) return result.rows;
  return [];
}
