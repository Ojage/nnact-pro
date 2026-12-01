import type { SyncEngine, SqlSyncStore } from "@nnact/shared";

export interface FieldSyncSession {
  accessToken: string;
  orgId: string;
  userId: string;
  role: string;
  branchPublicId?: string;
  environment: "production" | "sandbox";
}

export interface FieldSyncHandle {
  engine: SyncEngine;
  store: SqlSyncStore;
  key: string;
}
