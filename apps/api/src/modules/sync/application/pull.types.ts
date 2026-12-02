import type { EnvironmentKind, SyncCursor } from "@nnact/shared";

/** A bucket after the route has authorized it and resolved its internal ids. */
export type ResolvedBucket =
  | { kind: "branch"; label: string; branchId: string }
  | { kind: "tech"; label: string; userId: string; branchIds: string[] };

export interface PullInput {
  orgId: string;
  environment: EnvironmentKind;
  bucket: ResolvedBucket;
  after: SyncCursor | null;
  limit: number;
}

export interface ChangeRow {
  seq: number;
  txId: number;
  tableName: string;
  entityId: string;
  op: "upsert" | "delete";
  version: number | null;
}
