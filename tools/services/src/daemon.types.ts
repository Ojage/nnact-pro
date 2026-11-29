import type { OPS } from "./daemon.js";

export type Op = (typeof OPS)[number];

export interface LockRecord {
  pid: number;
  startTime: string;
}
