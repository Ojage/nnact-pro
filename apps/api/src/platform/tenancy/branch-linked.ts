import { and, eq, inArray } from "drizzle-orm";
import { db, estimates, estimateOptions, invoices, jobs } from "@nnact/db";
import { jobsInBranchSubquery, type BranchScope } from "./branch-scope.js";

export async function scopedJob(orgId: string, jobId: string, scope: BranchScope) {
  const [row] = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.orgId, orgId), eq(jobs.id, jobId), eq(jobs.branchId, scope.branchId)))
    .limit(1);
  return row ?? null;
}

export async function scopedEstimate(orgId: string, estimateId: string, scope: BranchScope) {
  const [row] = await db
    .select()
    .from(estimates)
    .where(and(
      eq(estimates.orgId, orgId),
      eq(estimates.id, estimateId),
      inArray(estimates.jobId, jobsInBranchSubquery(scope)),
    ))
    .limit(1);
  return row ?? null;
}

export async function scopedInvoice(orgId: string, invoiceId: string, scope: BranchScope) {
  const [row] = await db
    .select()
    .from(invoices)
    .where(and(
      eq(invoices.orgId, orgId),
      eq(invoices.id, invoiceId),
      inArray(invoices.jobId, jobsInBranchSubquery(scope)),
    ))
    .limit(1);
  return row ?? null;
}

export async function scopedEstimateOption(
  orgId: string,
  estimateId: string,
  optionId: string,
  scope: BranchScope,
) {
  const [row] = await db
    .select({ option: estimateOptions, estimate: estimates })
    .from(estimateOptions)
    .innerJoin(estimates, eq(estimates.id, estimateOptions.estimateId))
    .where(and(
      eq(estimateOptions.orgId, orgId),
      eq(estimateOptions.estimateId, estimateId),
      eq(estimateOptions.id, optionId),
      eq(estimates.orgId, orgId),
      inArray(estimates.jobId, jobsInBranchSubquery(scope)),
    ))
    .limit(1);
  return row ?? null;
}
