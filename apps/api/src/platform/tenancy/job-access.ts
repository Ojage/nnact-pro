import { and, eq } from "drizzle-orm";
import { db, jobs } from "@nnact/db";
import type { BranchScope } from "./branch-scope.js";

export async function canAccessJob(
  orgId: string,
  jobId: string,
  role: string,
  userId: string,
  scope?: BranchScope,
) {
  const conditions = [eq(jobs.orgId, orgId), eq(jobs.id, jobId)];
  if (scope) conditions.push(eq(jobs.branchId, scope.branchId));
  if (role === "technician") conditions.push(eq(jobs.assignedTo, userId));
  const [job] = await db.select({ id: jobs.id }).from(jobs).where(and(...conditions));
  return Boolean(job);
}
