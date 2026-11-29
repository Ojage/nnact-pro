export interface RebaseInput {
  table: string;
  opType: string;
  payload: Record<string, unknown>;
  /** Values the client saw at baseVersion, for the changed fields and the table's guard fields. */
  baseValues: Record<string, unknown> | undefined;
  /** The server's current row, camelCase. */
  current: Record<string, unknown>;
}

export type RebaseDecision =
  | { rebase: true }
  | { rebase: false; reason: "not_update" | "no_base_values" | "missing_base_value" | "server_changed_field" | "never_merge" };
