export type SyncTone = "success" | "warning" | "danger" | "dim";

export interface SyncSummary {
  label: string;
  value: string;
  tone: SyncTone;
  detail?: string;
  retryable: boolean;
}
