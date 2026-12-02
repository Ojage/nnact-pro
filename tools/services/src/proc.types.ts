export interface OwnedProcess {
  pid: number;
  startTime: string;
}

export type Ownership = "ours" | "orphaned-group" | "gone" | "reused";

export interface PortHolder {
  pid: number | null;
  command: string | null;
}
