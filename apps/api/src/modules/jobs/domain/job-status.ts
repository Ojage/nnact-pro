import type { JobStatus } from "@nnact/shared";
import type { JobRole } from "./job-status.types.js";
export type { JobRole } from "./job-status.types.js";

export function jobNumber(seq: number, prefix = "JOB", nextNumber = 1000): string {
  return `${prefix}-${String(nextNumber + seq).padStart(4, "0")}`;
}

const OFFICE_TRANSITIONS: Record<JobStatus, readonly JobStatus[]> = {
  draft: ["lead", "canceled"],
  lead: ["scheduled", "in_progress", "canceled"],
  scheduled: ["in_progress", "canceled", "lead"],
  in_progress: ["completed", "canceled"],
  completed: ["lead"],
  canceled: ["lead"],
};

const TECHNICIAN_TRANSITIONS: Record<JobStatus, readonly JobStatus[]> = {
  draft: [],
  lead: [],
  scheduled: ["in_progress"],
  in_progress: ["completed"],
  completed: [],
  canceled: [],
};

export function nextJobStatus(current: JobStatus, requested: JobStatus, role: JobRole): boolean {
  if (current === requested) return true;
  const table = role === "technician" ? TECHNICIAN_TRANSITIONS : OFFICE_TRANSITIONS;
  return table[current]?.includes(requested) ?? false;
}

export function jobStatusLabel(status: string): string {
  return status.replaceAll("_", " ");
}

export function isHiddenDraftJob(job: { status: string; agentRejectedAt?: Date | string | null }): boolean {
  return job.status === "draft" || Boolean(job.agentRejectedAt);
}
