/**
 * Opens a comeback case: policy gate, technician permission, duplicate
 * guard, repeat number, warranty snapshot, numbering, status history and
 * office notification. Shared by the comeback routes and the offline
 * diagnostics batch, so it lives here rather than in a route file.
 */
import { visibleJobsWhere } from "../adapters/db/job-visibility.js";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { db, jobs, equipment, comebackCases, comebackStatusHistory, comebackCommunications } from "@nnact/db";
import { COMEBACK_STATUS, COMEBACK_SEVERITY, COMEBACK_INTAKE_REASON, isOpenComeback, findComebackDuplicate, evalComebackWarranty, DEFAULT_COMEBACK_SETTINGS, type ComebackWarrantyStatus } from "@nnact/shared";
import { safeEmitActivity } from "../../../platform/audit/activities.js";
import { safeEmitEvent } from "../../plugins/index.js";
import { notifyComebackReportedToOffice } from "../../communications/index.js";
import { isOfficeRole, orgSettings, withComebackNumber } from "./comebacks.js";
import type { CaseRow } from "./create-comeback-case.types.js";

export const createCaseBody = z.object({
  originalJobId: z.string().uuid(),
  complaintSummary: z.string().trim().min(1).max(500).optional(),
  complaintDetails: z.string().trim().max(5000).optional(),
  intakeReason: z.enum(COMEBACK_INTAKE_REASON).optional(),
  severity: z.enum(COMEBACK_SEVERITY).optional(),
  equipmentId: z.string().uuid().nullable().optional(),
  reportedAt: z.string().datetime().optional(),
});

/** Evaluate + persist the stored warranty snapshot for a fresh case. */
async function snapshotWarrantyForOriginalJob(
  orgId: string,
  originalJobId: string | null,
  equipmentId: string | null,
  businessSettings: Awaited<ReturnType<typeof orgSettings>>,
): Promise<{ warrantyStatus: ComebackWarrantyStatus; workmanshipWarrantyEndsAt: Date | null; partsWarrantyEndsAt: Date | null }> {
  const settings = businessSettings.comeback ?? DEFAULT_COMEBACK_SETTINGS;
  let completedAt: Date | null = null;
  let equipmentExpiry: Date | null = null;
  if (originalJobId) {
    const [jobRow] = await db
      .select({ status: jobs.status, updatedAt: jobs.updatedAt })
      .from(jobs)
      .where(visibleJobsWhere(eq(jobs.id, originalJobId)))
      .limit(1);
    if (jobRow?.status === "completed") completedAt = jobRow.updatedAt;
  }
  if (equipmentId) {
    const [eqRow] = await db.select({ warrantyExpiry: equipment.warrantyExpiry }).from(equipment).where(eq(equipment.id, equipmentId)).limit(1);
    equipmentExpiry = eqRow?.warrantyExpiry ?? null;
  }
  const w = evalComebackWarranty({
    workmanshipWarrantyDays: settings.workmanshipWarrantyDays,
    partsWarrantyDays: settings.partsWarrantyDays,
    completedAt,
    equipmentWarrantyExpiry: equipmentExpiry,
  });
  return {
    warrantyStatus: w.status,
    workmanshipWarrantyEndsAt: w.workmanshipEndsAt,
    partsWarrantyEndsAt: w.partsEndsAt,
  };
}

/** HTTP-like error raised by write helpers so route/offline layers map statuses. */
export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Create a comeback case (shared by POST /, POST /jobs/:jobId/comeback, and
 * the mobile offline batch). Runs the full intake pipeline — policy gate,
 * technician permission, duplicate guard, repeat number, warranty snapshot,
 * org-scoped numbering, status history, and office notification — and returns
 * the inserted row plus any duplicate warning. Throws HttpError for policy,
 * permission, and not-found failures so callers can map statuses themselves.
 */
export async function createComebackCaseCore(
  orgId: string,
  claims: { userId: string; role: string },
  body: z.infer<typeof createCaseBody>,
  options: { orgSettingsCache?: Map<string, Awaited<ReturnType<typeof orgSettings>>> } = {},
): Promise<{ result: CaseRow; duplicates: string[] }> {
  let settings: Awaited<ReturnType<typeof orgSettings>>;
  const cached = options.orgSettingsCache?.get(orgId);
  if (cached) {
    settings = cached;
  } else {
    settings = await orgSettings(orgId);
    options.orgSettingsCache?.set(orgId, settings);
  }
  const comebackSettings = settings.comeback ?? DEFAULT_COMEBACK_SETTINGS;
  if (!comebackSettings.enabled) {
    throw new HttpError(403, "comeback intake is disabled for this organization");
  }

  const [originalJob] = await db
    .select({
      id: jobs.id,
      number: jobs.number,
      title: jobs.title,
      description: jobs.description,
      customerId: jobs.customerId,
      propertyId: jobs.propertyId,
      status: jobs.status,
      assignedTo: jobs.assignedTo,
      serviceCategory: jobs.serviceCategory,
      serviceAddress: jobs.serviceAddress,
      source: jobs.source,
    })
    .from(jobs)
    .where(visibleJobsWhere(and(eq(jobs.orgId, orgId), eq(jobs.id, body.originalJobId))))
    .limit(1);
  if (!originalJob) {
    throw new HttpError(404, "original job not found in this organization");
  }
  if (!isOfficeRole(claims.role)) {
    const allowed = comebackSettings.allowTechnicianSelfReport && originalJob.assignedTo === claims.userId;
    if (!allowed) {
      throw new HttpError(403, "technicians may only report comebacks from jobs assigned to them");
    }
  }

  // Duplicate guard: warn (never block) on an open, recent case for the same job.
  // Open-case scan and full-case count are independent reads — fetch in parallel.
  const [openRecentCases, priorCount] = await Promise.all([
    db
      .select({ id: comebackCases.id, caseNumber: comebackCases.caseNumber, originalJobId: comebackCases.originalJobId, complaintSummary: comebackCases.complaintSummary, createdAt: comebackCases.createdAt })
      .from(comebackCases)
      .where(
        and(
          eq(comebackCases.orgId, orgId),
          eq(comebackCases.originalJobId, originalJob.id),
          inArray(comebackCases.status, COMEBACK_STATUS.filter((s) => isOpenComeback(s))),
        ),
      ),
    db
      .select({ id: comebackCases.id })
      .from(comebackCases)
      .where(and(eq(comebackCases.orgId, orgId), eq(comebackCases.originalJobId, originalJob.id)))
      .then((rows) => rows.length),
  ]);
  const duplicate = findComebackDuplicate(openRecentCases as never, originalJob.id, body.complaintSummary ?? originalJob.title, {
    duplicateWindowDays: comebackSettings.duplicateWindowDays,
  });
  const duplicates = duplicate ? [duplicate.caseNumber] : [];
  const repeatNumber = priorCount + 1;

  const equipmentId = body.equipmentId ?? null;
  const warranty = await snapshotWarrantyForOriginalJob(orgId, originalJob.id, equipmentId, settings);

  const result = await withComebackNumber(orgId, originalJob.id, async (tx) => {
    const count = await tx
      .select({ id: comebackCases.id })
      .from(comebackCases)
      .where(and(eq(comebackCases.orgId, orgId)))
      .then((rows) => rows.length);
    return count;
  }, settings, async (tx, caseNumber) => {
    const [created] = await tx
      .insert(comebackCases)
      .values({
        orgId,
        caseNumber,
        originalJobId: originalJob.id,
        customerId: originalJob.customerId,
        propertyId: originalJob.propertyId,
        equipmentId,
        reportedBy: claims.userId,
        reportedAt: body.reportedAt ? new Date(body.reportedAt) : new Date(),
        intakeReason: body.intakeReason ?? "CUSTOMER_CALLED",
        complaintSummary: body.complaintSummary ?? originalJob.title,
        complaintDetails: body.complaintDetails ?? null,
        originalComplaint: originalJob.title,
        originalDiagnosis: originalJob.description ?? null,
        originalRepairSummary: `${originalJob.number ?? ""} — ${originalJob.title}`.trim(),
        severity: body.severity ?? "MEDIUM",
        status: "REPORTED",
        warrantyStatus: warranty.warrantyStatus,
        workmanshipWarrantyEndsAt: warranty.workmanshipWarrantyEndsAt,
        partsWarrantyEndsAt: warranty.partsWarrantyEndsAt,
        repeatNumber,
        escalationLevel: 0,
        escalated: false,
        customerConfirmation: "NOT_CONTACTED",
        monitoringOutcome: "PENDING",
        billingDecision: "PENDING_REVIEW",
        chargeAmountCents: 0,
        version: 1,
      })
      .returning();
    await tx.insert(comebackStatusHistory).values({
      orgId,
      caseId: created.id,
      fromStatus: null,
      toStatus: "REPORTED",
      changedBy: claims.userId,
      reason: "comeback reported",
    });
    await tx.insert(comebackCommunications).values({
      orgId,
      caseId: created.id,
      kind: "COMPLAINT_RECEIVED",
      summary: `Comeback ${caseNumber} reported against job ${originalJob.number ?? ""}: "${created.complaintSummary}"`,
      happenedAt: created.reportedAt,
      createdBy: claims.userId,
    });
    return created;
  });

  safeEmitActivity(orgId, "comeback.reported", `Comeback ${result.caseNumber} reported against ${originalJob.number ?? "job"}`, {
    customerId: result.customerId,
    jobId: result.originalJobId ?? undefined,
  });
  void safeEmitEvent(orgId, "comeback.reported", { id: result.id, caseNumber: result.caseNumber, originalJobId: result.originalJobId });
  void notifyComebackReportedToOffice(orgId, claims.userId, claims.userId, result.caseNumber, result.complaintSummary);

  return { result, duplicates };
}
