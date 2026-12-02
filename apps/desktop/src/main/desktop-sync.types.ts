import type { SyncRunSummary } from "@nnact/shared";

/** What the setup screen and the console's sync badge show. */
export interface SyncProgress {
  phase: "starting" | "downloading" | "uploading" | "done" | "offline" | "error";
  /** Rows received so far in this run. */
  pulled: number;
  /** Changes still waiting to reach the server. */
  pending: number;
  message?: string;
  summary?: SyncRunSummary;
}
