import { and, eq, isNull, ne } from "drizzle-orm";
import { activities, db, jobs } from "@nnact/db";
import type { BranchScope } from "../tenancy/branch-scope.js";

export interface ActivityRefs {
  customerId?: string | null;
  jobId?: string | null;
  scope?: BranchScope;
}

export async function safeEmitActivity(
  orgId: string,
  kind: string,
  summary: string,
  refs: ActivityRefs = {},
): Promise<void> {
  try {
    let { customerId, jobId } = refs;
    if (jobId && !customerId) {
      const conditions = [eq(jobs.orgId, orgId), eq(jobs.id, jobId), ne(jobs.status, "draft"), isNull(jobs.agentRejectedAt)];
      if (refs.scope) conditions.push(eq(jobs.branchId, refs.scope.branchId));
      const [job] = await db.select({ customerId: jobs.customerId }).from(jobs).where(and(...conditions));
      if (job) customerId = job.customerId;
    }
    await db.insert(activities).values({
      orgId,
      customerId: customerId ?? null,
      jobId: jobId ?? null,
      kind,
      summary,
    });
  } catch (err) {
    console.error(`[activities] emit failed (kind=${kind}):`, err);
  }
}
