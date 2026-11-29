/**
 * The subset of an async SQLite client the sync store needs. expo-sqlite's
 * SQLiteDatabase satisfies it as is; desktop and tests adapt their driver.
 */
export interface SqlClient {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlParam[]): Promise<unknown>;
  getAllAsync<T>(source: string, params: SqlParam[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export type SqlParam = string | number | null;

export interface OutboxRecord {
  op_id: string;
  op_json: string;
  attempts: number;
  next_attempt_at: number;
  state: "pending" | "conflict" | "needs_attention" | "dead_letter";
  last_error: string | null;
  conflict_id: string | null;
  created_at: number;
}

export interface LocalRowRecord {
  id: string;
  version: number | null;
  row_json: string;
}
