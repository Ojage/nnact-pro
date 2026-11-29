export interface RunRecord {
  name: string;
  pid: number;
  startTime: string;
  startedAt: string;
  state: "running" | "exited";
  exitCode?: number | null;
  signal?: string | null;
  endedAt?: string;
  error?: string;
}
