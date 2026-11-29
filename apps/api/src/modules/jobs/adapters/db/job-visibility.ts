import { and, isNull, ne, type SQL } from "drizzle-orm";
import { jobs } from "@nnact/db";

export function visibleJobsWhere<T extends SQL | undefined>(condition?: T): SQL | undefined {
  const visible = and(ne(jobs.status, "draft"), isNull(jobs.agentRejectedAt));
  return condition ? and(visible, condition) : visible;
}

export { isHiddenDraftJob } from "../../domain/job-status.js";
