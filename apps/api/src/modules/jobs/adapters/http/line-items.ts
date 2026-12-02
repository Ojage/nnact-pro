import { visibleJobsWhere } from "../db/job-visibility.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db, lineItems, jobs } from "@nnact/db";
import { sumLines, jobCost, jobMargin } from "../../domain/totals.js";
import { resolveOrgId } from "../../../../platform/tenancy/org-context.js";
import { safeEmitActivity } from "../../../../platform/audit/activities.js";
import { verifiedClaims } from "../../../../platform/auth/authorization.js";
import { canAccessJob } from "../../../../platform/tenancy/job-access.js";
import { branchJobWhere, resolveBranchScope, type BranchScope } from "../../../../platform/tenancy/branch-scope.js";

const createBody = z.object({
  description: z.string().min(1),
  quantity: z.number().int().positive().default(1),
  unitPrice: z.number().int().nonnegative(),
  unitCost: z.number().int().nonnegative().default(0),
});

const patchBody = z.object({
  description: z.string().min(1).optional(),
  quantity: z.number().int().positive().optional(),
  unitPrice: z.number().int().nonnegative().optional(),
  unitCost: z.number().int().nonnegative().optional(),
});

async function recomputeJobTotals(orgId: string, jobId: string, scope: BranchScope) {
  const [job] = await db
    .select({ laborCostCents: jobs.laborCostCents })
    .from(jobs)
    .where(visibleJobsWhere(and(branchJobWhere(scope), eq(jobs.id, jobId))));
  const laborCents = job?.laborCostCents ?? 0;

  const items = await db
    .select()
    .from(lineItems)
    .where(and(eq(lineItems.orgId, orgId), eq(lineItems.jobId, jobId)));
  const total = sumLines(items);
  const cost = jobCost(items, laborCents);
  const margin = jobMargin(total, cost);

  await db.update(jobs).set({ total }).where(and(branchJobWhere(scope), eq(jobs.id, jobId)));
  return { total, cost, margin };
}

export async function lineItemRoutes(app: FastifyInstance) {
  app.get("/jobs/:jobId/line-items", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    const { jobId } = req.params as { jobId: string };
    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;
    if (!(await canAccessJob(orgId, jobId, claims.role, claims.userId, branchScope))) {
      return reply.code(404).send({ error: "job not found" });
    }
    return db
      .select()
      .from(lineItems)
      .where(and(eq(lineItems.orgId, orgId), eq(lineItems.jobId, jobId)));
  });

  app.post("/jobs/:jobId/line-items", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    const { jobId } = req.params as { jobId: string };
    const parsed = createBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;
    if (!(await canAccessJob(orgId, jobId, claims.role, claims.userId, branchScope))) {
      return reply.code(404).send({ error: "job not found" });
    }

    const [row] = await db.insert(lineItems).values({ orgId, jobId, ...parsed.data }).returning();
    const { total, cost, margin } = await recomputeJobTotals(orgId, jobId, branchScope);
    safeEmitActivity(orgId, "line_item.added", `Added line item: ${row.description}`, { jobId });
    return reply.code(201).send({ lineItem: row, jobTotal: total, jobCostCents: cost, jobMarginCents: margin });
  });

  app.patch("/line-items/:id", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    const { id } = req.params as { id: string };
    const parsed = patchBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;
    const [existing] = await db
      .select({ id: lineItems.id, jobId: lineItems.jobId, description: lineItems.description })
      .from(lineItems)
      .where(and(eq(lineItems.orgId, orgId), eq(lineItems.id, id)));
    if (!existing || !(await canAccessJob(orgId, existing.jobId, claims.role, claims.userId, branchScope))) {
      return reply.code(404).send({ error: "not found" });
    }

    const [updated] = await db
      .update(lineItems)
      .set(parsed.data)
      .where(and(eq(lineItems.orgId, orgId), eq(lineItems.id, id)))
      .returning();
    if (!updated) return reply.code(404).send({ error: "not found" });
    const { total, cost, margin } = await recomputeJobTotals(orgId, updated.jobId, branchScope);
    safeEmitActivity(orgId, "line_item.updated", `Updated line item: ${updated.description}`, { jobId: updated.jobId });
    return { lineItem: updated, jobTotal: total, jobCostCents: cost, jobMarginCents: margin };
  });

  app.delete("/line-items/:id", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    const { id } = req.params as { id: string };

    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;
    const [existing] = await db
      .select({ id: lineItems.id, jobId: lineItems.jobId, description: lineItems.description })
      .from(lineItems)
      .where(and(eq(lineItems.orgId, orgId), eq(lineItems.id, id)));
    if (!existing || !(await canAccessJob(orgId, existing.jobId, claims.role, claims.userId, branchScope))) {
      return reply.code(404).send({ error: "not found" });
    }

    const [removed] = await db
      .delete(lineItems)
      .where(and(eq(lineItems.orgId, orgId), eq(lineItems.id, id)))
      .returning();
    if (!removed) return reply.code(404).send({ error: "not found" });
    const { total, cost, margin } = await recomputeJobTotals(orgId, removed.jobId, branchScope);
    safeEmitActivity(orgId, "line_item.removed", `Removed line item: ${removed.description}`, { jobId: removed.jobId });
    return { ok: true, jobTotal: total, jobCostCents: cost, jobMarginCents: margin };
  });
}
