import { DatabaseSync } from "node:sqlite";
import type { SqlClient, SqlParam } from "@nnact/shared";

/**
 * Adapts Node's built-in SQLite (no native module to compile) to the
 * SqlClient interface the shared sync store expects. WAL and FULL sync keep
 * committed work through a power cut, which branch offices see often.
 */
export function openSqlClient(file: string): { client: SqlClient; close: () => void } {
  const database = new DatabaseSync(file);
  database.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;");
  let depth = 0;
  const client: SqlClient = {
    async execAsync(source: string) {
      database.exec(source);
    },
    async runAsync(source: string, params: SqlParam[]) {
      return database.prepare(source).run(...params);
    },
    async getAllAsync<T>(source: string, params: SqlParam[]) {
      return database.prepare(source).all(...params) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>) {
      // Nested calls join the outer transaction.
      if (depth > 0) return task();
      depth += 1;
      database.exec("BEGIN IMMEDIATE");
      try {
        await task();
        database.exec("COMMIT");
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      } finally {
        depth -= 1;
      }
    },
  };
  return { client, close: () => database.close() };
}
