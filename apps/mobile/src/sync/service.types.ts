export interface SyncServiceOptions {
  apiUrl: string;
  orgId: string;
  token: string;
  branchPublicId?: string;
}

export type OfflineOpKind =
  | "measurement.create"
  | "session.create"
  | "session.patch"
  | "correction.create"
  | "job.status"
  | "comeback.create";

export interface OfflineOperation {
  opId: string;
  kind: OfflineOpKind;
  payload: Record<string, unknown>;
}

export interface FieldPackage {
  packageVersion: number;
  generatedAt: string;
  job: Record<string, unknown>;
  customer: Record<string, unknown> | null;
  equipment: Record<string, unknown> | null;
  session: Record<string, unknown> | null;
  workflow: Record<string, unknown> | null;
  steps: Array<Record<string, unknown>>;
  measurements: Array<Record<string, unknown>>;
  lineItems: Array<Record<string, unknown>>;
  statusHistory: Array<Record<string, unknown>>;
  activity: Array<Record<string, unknown>>;
  supportState: string;
  downloadReady: boolean;
}

export interface MediaOutboxItem {
  mediaId: string;
  kind: "photo" | "voice_note";
  jobId: string;
  localUri: string;
  durationMs: number | null;
  attempts: number;
  createdAt: string;
}

export interface FieldSyncResult {
  downloaded: number;
  queuedBeforeFlush: number;
  flushed: number;
  failed: number;
  flushedMedia: number;
  mediaFailed: number;
  queuedMedia: number;
  cachedJobs: string[];
  rbModels: number;
  cachedComebacks: number;
}

export interface OutboxRow {
  op_id: string;
  kind: OfflineOpKind;
  payload_json: string;
  attempts: number;
}

export interface OutboxResult {
  opId?: string;
  ok?: boolean;
  duplicate?: boolean;
  conflict?: { currentVersion: number };
  code?: string;
  retryable?: boolean;
  error?: string | { code?: string; message?: string; kind?: string; retryable?: boolean } | null;
}

export type OutboxDecision = {
  opId: string;
  status: "delete" | "defer" | "quarantine";
  message?: string;
};

export type MediaDecision = {
  status: "success" | "duplicate" | "defer" | "quarantine";
  message?: string;
};

export interface PackageRow {
  payload_json: string;
}

export interface MediaOutboxRow {
  media_id: string;
  kind: string;
  job_id: string;
  file_uri: string;
  duration_ms: number | null;
  attempts: number;
  last_error: string | null;
  created_at: string;
}

export interface JsonRow {
  payload_json: string;
}

export interface CachedAtRow {
  cached_at: string;
}

export interface CountRow {
  count: number;
}

export interface NotificationRow {
  id: string;
  payload_json: string;
  read: number;
  flushed: number;
}

export interface NotificationIdRow {
  id: string;
}

export interface MediaCacheRow {
  file_key: string;
  local_uri: string;
}

export interface MediaIndexRow {
  payload_json: string;
}

export interface ComebackCacheRow {
  id: string;
  payload_json: string;
  cached_at: string;
}

export interface ComebackDetailCacheRow {
  id: string;
  payload_json: string;
  cached_at: string;
}
