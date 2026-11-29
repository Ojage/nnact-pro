import type { SyncActor } from "./executor.types.js";

export interface ListConflictsInput {
  orgId: string;
  /** null: every branch (owners and 'all' users). */
  branchIds: string[] | null;
  status: "open" | "resolved" | "dismissed" | "all";
  limit: number;
}

export interface ResolveConflictInput {
  orgId: string;
  conflictId: string;
  decision: "keep_server" | "apply_client";
  /** apply_client only: the client fields to apply; all of them when omitted. */
  fields?: string[];
  note?: string;
  resolver: SyncActor;
  branchIds: string[] | null;
}

export type ResolveConflictResult =
  | { ok: true; version: number | null }
  | { ok: false; code: 404 | 409 | 422; error: string };
