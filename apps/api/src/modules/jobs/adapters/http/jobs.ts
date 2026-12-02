import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { and, desc, eq, or } from "drizzle-orm";
import { db, jobs, users, jobStatusHistory, customers } from "@nnact/db";
import { JOB_STATUS } from "@nnact/shared";
import { resolveOrgId } from "../../../../platform/tenancy/org-context.js";
import { safeEmitActivity } from "../../../../platform/audit/activities.js";
import { safeEmitEvent } from "../../../plugins/index.js";
import { safeNotifyUser } from "../../../communications/index.js";
import { technicianJobPatchAllowed, verifiedClaims } from "../../../../platform/auth/authorization.js";
import { jobStatusLabel, nextJobStatus, type JobRole } from "../../domain/job-status.js";
import { createJobInOrg } from "../db/job-repository.js";
import { canAccessJob } from "../../../../platform/tenancy/job-access.js";
import { visibleJobsWhere } from "../db/job-visibility.js";
import { branchJobWhere, resolveBranchScope } from "../../../../platform/tenancy/branch-scope.js";


/** Staff-created jobs cannot start life as an unreviewed AI draft. */
const staffJobStatus = z.enum(JOB_STATUS).refine((status) => status !== "draft", {
  message: "draft status is reserved for the intake agent",
});

const createBody = z.object({
  customerId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  status: staffJobStatus.optional(),
  scheduledAt: z.string().datetime().optional(),
  total: z.number().int().nonnegative().optional(),
  laborCostCents: z.number().int().nonnegative().optional().default(0),
});

export const jobPatchBody = z.object({
  status: staffJobStatus.optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  total: z.number().int().nonnegative().optional(),
  laborCostCents: z.number().int().nonnegative().optional(),
  cancelReason: z.string().trim().min(1).max(500).optional(),
  /** Dispatcher quick-money snapshot: advance received from the customer for this job. */
  advanceReceivedCents: z.number().int().nonnegative().max(999_999_999).optional(),
  /** Dispatcher quick-money snapshot: balance the customer still owes after the advance. */
  customerBalanceCents: z.number().int().nonnegative().max(999_999_999).optional(),
  /** Dispatcher quick-money snapshot: money set aside from this job to cover expenses. */
  expenseAllowanceCents: z.number().int().nonnegative().max(999_999_999).optional(),
});

const importJobRow = z.object({
  /** Optional pre-created customer id. */
  customerId: z.string().uuid().optional(),
  /** Create-or-lookup customer describing the paper record. */
  customer: z
    .object({
      name: z.string().trim().min(1),
      phone: z.string().trim().optional(),
      email: z.string().trim().optional(),
    })
    .optional(),
  title: z.string().trim().min(1, "title is required"),
  description: z.string().trim().optional(),
  /** YYYY-MM-DD date the historical job was (originally) done on. */
  date: z.string().trim().optional(),
  status: staffJobStatus.optional().default("completed"),
  total: z.number().int().nonnegative().optional().default(0),
});

const importJobsBody = z.object({
  jobs: z.array(importJobRow).min(1).max(500),
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseImportDate(raw: string | undefined): Date | undefined {
  if (!raw) return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return undefined;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  if (Number.isNaN(dt.getTime())) return undefined;
  return dt;
}

function officeRole(role: string): role is "owner" | "dispatcher" {
  return role === "owner" || role === "dispatcher";
}

export async function jobRoutes(app: FastifyInstance) {
  app.get("/", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;

    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;

    const { skip, take } = req.query as { skip?: string; take?: string };
    const s = skip ? parseInt(skip, 10) : 0;
    const t = take ? Math.min(parseInt(take, 10) || 50, 200) : 50;
    const conditions = [branchJobWhere(branchScope)];
    if (claims.role === "technician") conditions.push(eq(jobs.assignedTo, claims.userId));
    return db.select().from(jobs).where(visibleJobsWhere(and(...conditions))).orderBy(desc(jobs.createdAt)).limit(t).offset(s);
  });

  app.get("/:id/history", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    const { id } = req.params as { id: string };
    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;
    if (!(await canAccessJob(orgId, id, claims.role, claims.userId, branchScope))) {
      return reply.code(404).send({ error: "not found" });
    }
    return db
      .select()
      .from(jobStatusHistory)
      .where(and(eq(jobStatusHistory.orgId, orgId), eq(jobStatusHistory.jobId, id)))
      .orderBy(desc(jobStatusHistory.createdAt));
  });

  app.get("/:id", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    const { id } = req.params as { id: string };
    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;
    const conditions = [branchJobWhere(branchScope), eq(jobs.id, id)];
    if (claims.role === "technician") conditions.push(eq(jobs.assignedTo, claims.userId));
    const [row] = await db.select().from(jobs).where(visibleJobsWhere(and(...conditions))).limit(1);
    if (!row) return reply.code(404).send({ error: "not found" });
    return row;
  });

  app.post("/", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (!officeRole(claims.role)) {
      return reply.code(403).send({ error: "only owners and dispatchers may create jobs" });
    }

    const parsed = createBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { scheduledAt, ...rest } = parsed.data;
    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;

    const row = await db.transaction(async (tx) =>
      createJobInOrg(tx, {
        orgId,
        branchId: branchScope.branchId,
        actorUserId: claims.userId,
        values: {
          ...rest,
          scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
        },
      }),
    );

    if (!row) return reply.code(500).send({ error: "failed to create job" });

    safeEmitActivity(orgId, "job.created", `Created job ${row.number ?? ""}: ${row.title}`, {
      customerId: row.customerId,
      jobId: row.id,
    });
    void safeEmitEvent(orgId, "job.created", { id: row.id, title: row.title, number: row.number, customerId: row.customerId, status: row.status });
    return reply.code(201).send(row);
  });

  app.patch("/:id", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;

    const { id } = req.params as { id: string };
    const parsed = jobPatchBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    if (claims.role === "secretary") {
      return reply.code(403).send({ error: "secretaries cannot modify jobs" });
    }

    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;

    const [before] = await db
      .select({ id: jobs.id, status: jobs.status, assignedTo: jobs.assignedTo, title: jobs.title })
      .from(jobs)
      .where(visibleJobsWhere(and(branchJobWhere(branchScope), eq(jobs.id, id))))
      .limit(1);
    if (!before) return reply.code(404).send({ error: "not found" });

    const isTechnician = claims.role === "technician";
    if (isTechnician) {
      if (!technicianJobPatchAllowed(parsed.data as Record<string, unknown>)) {
        return reply.code(403).send({
          error: "technicians may only start or complete their assigned jobs",
        });
      }
      if (before.assignedTo !== claims.userId) {
        return reply.code(403).send({ error: "job is not assigned to this technician" });
      }
    }

    const next = parsed.data.status;
    if (next !== undefined && next !== before.status) {
      if (!nextJobStatus(before.status, next, claims.role as JobRole)) {
        return reply.code(409).send({
          error: "invalid job status transition",
          currentStatus: before.status,
          requestedStatus: next,
        });
      }
      if (next === "canceled") {
        if (!parsed.data.cancelReason) {
          return reply.code(400).send({ error: "a cancel reason is required when canceling a job" });
        }
      }
    }

    if (parsed.data.assignedTo !== undefined && parsed.data.assignedTo !== before.assignedTo) {
      if (parsed.data.assignedTo !== null) {
        const [target] = await db
          .select({ id: users.id, active: users.active })
          .from(users)
          .where(and(eq(users.orgId, orgId), eq(users.id, parsed.data.assignedTo)))
          .limit(1);
        if (!target || !target.active) {
          return reply.code(400).send({ error: "assignedTo must be an active team member in this organization" });
        }
      }
    }

    const { scheduledAt, cancelReason: _cancelReason, ...rest } = parsed.data;
    const [row] = await db
      .update(jobs)
      .set({
        ...rest,
        ...(scheduledAt !== undefined
          ? { scheduledAt: scheduledAt ? new Date(scheduledAt) : null }
          : {}),
      })
      .where(visibleJobsWhere(and(branchJobWhere(branchScope), eq(jobs.id, id))))
      .returning();
    if (!row) return reply.code(404).send({ error: "not found" });

    if (parsed.data.status) {
      await db.insert(jobStatusHistory).values({
        orgId,
        jobId: row.id,
        fromStatus: before.status,
        toStatus: row.status,
        changedBy: claims.userId,
        reason: parsed.data.cancelReason ?? null,
      });

      const label = jobStatusLabel(parsed.data.status);
      safeEmitActivity(orgId, "job.status_changed", `Job marked ${label}: ${row.title}`, {
        customerId: row.customerId,
        jobId: row.id,
      });
      void safeEmitEvent(orgId, "job.status_changed", {
        id: row.id,
        customerId: row.customerId,
        status: row.status,
      });
      if (row.assignedTo) {
        void safeNotifyUser(orgId, row.assignedTo, {
          type: "job.status_changed",
          title: `Job ${label}`,
          body: row.title,
          link: `/jobs/${row.id}`,
          jobId: row.id,
        });
      }
    }

    if (
      parsed.data.assignedTo !== undefined &&
      parsed.data.assignedTo &&
      parsed.data.assignedTo !== before.assignedTo
    ) {
      void safeNotifyUser(orgId, parsed.data.assignedTo, {
        type: "job.assigned",
        title: "Job assigned to you",
        body: row.title,
        link: `/jobs/${row.id}`,
        jobId: row.id,
      });
      void safeEmitEvent(orgId, "job.assigned", {
        id: row.id,
        technicianId: parsed.data.assignedTo,
      });
    }

    return row;
  });

  /**
   * Bulk-backfill historical paper jobs. Each row references an existing
   * customer id, or describes a customer by phone/email/name so the import can
   * reuse or create one. Job numbers are allocated per org inside the same
   * advisory lock as normal creation, and each created job gets a status
   * history entry so the timeline stays truthful.
   */
  app.post("/import", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (!officeRole(claims.role)) {
      return reply.code(403).send({ error: "only owners and dispatchers may import jobs" });
    }

    const branchScope = await resolveBranchScope(req, reply);
    if (!branchScope || reply.sent) return;

    const parsed = importJobsBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const created: typeof jobs.$inferSelect[] = [];
    const skipped: Array<{ index: number; reason: string }> = [];
    const rows = parsed.data.jobs;

    await db.transaction(async (tx) => {
      // Warm the customer lookup cache once for the whole batch.
      const allCustomers = await tx
        .select()
        .from(customers)
        .where(eq(customers.orgId, orgId));
      const byId = new Map<string, typeof customers.$inferSelect>(allCustomers.map((c) => [c.id, c]));
      const byPhone = new Map<string, typeof customers.$inferSelect>();
      const byEmail = new Map<string, typeof customers.$inferSelect>();
      const byName = new Map<string, typeof customers.$inferSelect>();
      for (const c of allCustomers) {
        if (c.phone) byPhone.set(c.phone.trim().toLowerCase(), c);
        if (c.email) byEmail.set(c.email.trim().toLowerCase(), c);
        if (c.name) byName.set(c.name.trim().toLowerCase(), c);
      }

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        let customerId = row.customerId ?? null;

        if (row.customerId) {
          const known = byId.get(row.customerId);
          if (!known) {
            skipped.push({ index: i, reason: "customer not found in this organization" });
            continue;
          }
        } else if (row.customer) {
          const { phone, email, name } = row.customer;
          const phoneKey = phone ? phone.trim().toLowerCase() : "";
          const emailKey = email ? email.trim().toLowerCase() : "";
          const nameKey = name.trim().toLowerCase();
          const match =
            (phoneKey && byPhone.get(phoneKey)) ||
            (emailKey && EMAIL_RE.test(emailKey) && byEmail.get(emailKey)) ||
            byName.get(nameKey);

          if (match) {
            customerId = match.id;
          } else {
            if (email && !EMAIL_RE.test(email)) {
              skipped.push({ index: i, reason: "invalid email, customer not created" });
              continue;
            }
            const [next] = await tx
              .insert(customers)
              .values({
                orgId,
                name: name.trim(),
                phone: phone?.trim() ? phone.trim() : null,
                email: email?.trim() ? email.trim() : null,
              })
              .returning();
            byId.set(next.id, next);
            if (next.phone) byPhone.set(next.phone.trim().toLowerCase(), next);
            if (next.email) byEmail.set(next.email.trim().toLowerCase(), next);
            if (next.name) byName.set(next.name.trim().toLowerCase(), next);
            customerId = next.id;
          }
        } else {
          skipped.push({ index: i, reason: "no customer reference provided" });
          continue;
        }
        if (!customerId) {
          skipped.push({ index: i, reason: "could not resolve a customer" });
          continue;
        }

        const jobDate = parseImportDate(row.date);
        if (row.date && !jobDate) {
          skipped.push({ index: i, reason: "invalid date, expected YYYY-MM-DD" });
          continue;
        }

        const job = await createJobInOrg(tx, {
          orgId,
          branchId: branchScope.branchId,
          actorUserId: claims.userId,
          reason: "imported historical job",
          createdAt: jobDate,
          updatedAt: jobDate,
          values: {
            customerId,
            title: row.title,
            description: row.description?.trim() || null,
            status: row.status,
            source: "staff",
            preferredDate: jobDate ? jobDate.toISOString().slice(0, 10) : null,
            scheduledAt: jobDate,
            total: row.total,
          },
        });
        created.push(job);
      }
    });

    if (created.length > 0) {
      safeEmitActivity(orgId, "job.created", `Imported ${created.length} historical job${created.length === 1 ? "" : "s"}`, {
        customerId: created[0].customerId,
      });
      void safeEmitEvent(orgId, "job.import", {
        count: created.length,
        skipped: skipped.length,
      });
    }

    return { created, skipped };
  });
}