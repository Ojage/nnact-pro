export type OfficeStatus = "idle" | "working" | "waiting" | "error";

export type LogLevel = "debug" | "info" | "warn" | "error";

export type Fields = Record<string, string | number | boolean | null | undefined>;

export interface CurrentRun {
  runId: string;
  orgId: string;
  task: string;
  label: string;
  stepName: string | null;
  stepIndex: number;
  stepCount: number;
  startedAt: string;
}
