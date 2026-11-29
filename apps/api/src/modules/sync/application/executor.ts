import { and, eq, sql, type SQL } from "drizzle-orm";
import { z } from "zod";

import * as dbSchema from "@nnact/db/schema";
import type { Database, Queryable } from "@nnact/db";
import type {
  SyncOpDTO,
  SyncResultDTO,
  SyncOpTable,
  SyncErrorKind,
} from "@nnact/shared";
import type { JobStatus } from "@nnact/shared";
import type { UserRole } from "../../../platform/auth/authorization.js";
import { nextJobStatus } from "../../jobs/index.js";
import { createJobInOrg } from "../../jobs/index.js";
import { patchOf } from "../../../platform/validation/zod-patch.js";

type Db = Database;
type Tx = Queryable;

export interface SyncActor {
  role: UserRole;
  userId: string;
  branchId?: string;
}

function err(opId: string, kind: SyncErrorKind, message: string): SyncResultDTO {
  return { opId, ok: false, error: { kind, message } };
}

async function executeRows(tx: Tx, query: SQL): Promise<Array<Record<string, unknown>>> {
  // CONSTRAINT: postgres-js returns an array of rows; node-postgres and the
  // test doubles return `{ rows }`. Accept both.
  const result: unknown = await tx.execute(query);
  if (Array.isArray(result)) return result as Array<Record<string, unknown>>;
  if (result && typeof result === "object" && "rows" in result && Array.isArray(result.rows)) {
    return result.rows;
  }
  return [];
}

function conflict(opId: string, currentVersion: number): SyncResultDTO {
  return { opId, ok: false, conflict: { currentVersion } };
}

function classifyError(error: unknown): SyncErrorKind {
  const message = (error as Error)?.message ?? "";
  if (!message) return "unknown";
  if (/parse|validation|reference/i.test(message)) return "validation";
  if (/deadlock|lock|serialization|conflict/i.test(message)) return "retryable";
  if (/connection|closed|econnreset/i.test(message)) return "fatal";
  return "unknown";
}

const JobCreate = z.object({
  customerId: z.string().uuid(),
  propertyId: z.string().uuid().nullable().optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  status: z.enum(["lead", "scheduled", "in_progress", "completed", "canceled"]).default("lead"),
  scheduledAt: z.string().datetime().nullable().optional(),
  total: z.number().int().min(0).default(0),
  laborCostCents: z.number().int().min(0).default(0),
  cancelReason: z.string().trim().min(1).max(500).optional(),
}).strict();

const LineItemCreate = z.object({
  jobId: z.string().uuid(),
  description: z.string().min(1),
  quantity: z.number().int().min(1).default(1),
  unitPrice: z.number().int().min(0).default(0),
  unitCost: z.number().int().min(0).default(0),
}).strict();

const InvoiceCreate = z.object({
  jobId: z.string().uuid(),
  number: z.string().min(1),
  status: z.enum(["draft", "sent", "paid", "void"]).default("draft"),
  total: z.number().int().min(0).default(0),
  dueAt: z.string().datetime().nullable().optional(),
}).strict();

const AppointmentCreate = z.object({
  jobId: z.string().uuid(),
  technicianId: z.string().uuid().nullable().optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
}).strict();

const CustomerCreate = z.object({
  name: z.string().min(1),
  email: z.string().email().nullable().optional(),
  phone: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
}).strict();

const EstimateCreate = z.object({
  jobId: z.string().uuid(),
  total: z.number().int().min(0).default(0),
  accepted: z.boolean().default(false),
}).strict();

const PaymentCreate = z.object({
  invoiceId: z.string().uuid(),
  amount: z.number().int().min(1),
  method: z.enum(["manual", "card", "cash", "check"]).default("manual"),
  reference: z.string().nullable().optional(),
  paidAt: z.string().datetime().nullable().optional(),
}).strict();

function nonEmptyPartial<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  return patchOf(schema).refine((value) => Object.keys(value).length > 0, "update payload cannot be empty");
}

const CREATE_SCHEMAS: Record<SyncOpTable, z.ZodType<Record<string, unknown>>> = {
  jobs: JobCreate,
  line_items: LineItemCreate,
  invoices: InvoiceCreate,
  appointments: AppointmentCreate,
  customers: CustomerCreate,
  estimates: EstimateCreate,
  payments: PaymentCreate,
};

const UPDATE_SCHEMAS: Record<SyncOpTable, z.ZodType<Record<string, unknown>>> = {
  jobs: nonEmptyPartial(JobCreate),
  line_items: nonEmptyPartial(LineItemCreate),
  invoices: nonEmptyPartial(InvoiceCreate),
  appointments: nonEmptyPartial(AppointmentCreate),
  customers: nonEmptyPartial(CustomerCreate),
  estimates: nonEmptyPartial(EstimateCreate),
  payments: nonEmptyPartial(PaymentCreate),
};

/** The syncable tables; each has id, orgId and version columns. */
type SyncTable =
  | typeof dbSchema.jobs
  | typeof dbSchema.lineItems
  | typeof dbSchema.invoices
  | typeof dbSchema.appointments
  | typeof dbSchema.customers
  | typeof dbSchema.estimates
  | typeof dbSchema.payments;

const TABLES: Record<SyncOpTable, SyncTable> = {
  jobs: dbSchema.jobs,
  line_items: dbSchema.lineItems,
  invoices: dbSchema.invoices,
  appointments: dbSchema.appointments,
  customers: dbSchema.customers,
  estimates: dbSchema.estimates,
  payments: dbSchema.payments,
};

const JOB_LINKED_TABLES = new Set(["line_items", "appointments", "estimates", "invoices"]);

function jobLinkedBranchPredicate(
  tableName: string,
  table: SyncTable,
  orgId: string,
  branchId?: string,
): SQL | undefined {
  if (!branchId || !JOB_LINKED_TABLES.has(tableName) || !("jobId" in table)) return undefined;
  return sql`EXISTS (SELECT 1 FROM jobs j WHERE j.id = ${table.jobId} AND j.org_id = ${orgId} AND j.branch_id = ${branchId})`;
}

async function rowBelongsToOrg(tx: Tx, tableName: string, id: string, orgId: string) {
  const rows = await executeRows(
    tx,
    sql`SELECT id FROM ${sql.identifier(tableName)} WHERE id = ${id} AND org_id = ${orgId} LIMIT 1`,
  );
  return rows.length > 0;
}

async function rowInScope(
  tx: Tx,
  tableName: string,
  id: string,
  orgId: string,
  branchId?: string,
) {
  if (!branchId) return rowBelongsToOrg(tx, tableName, id, orgId);
  if (tableName === "jobs") {
    const rows = await executeRows(
      tx,
      sql`SELECT id FROM jobs WHERE id = ${id} AND org_id = ${orgId} AND branch_id = ${branchId} LIMIT 1`,
    );
    return rows.length > 0;
  }
  if (JOB_LINKED_TABLES.has(tableName)) {
    const rows = await executeRows(
      tx,
      sql`SELECT t.id FROM ${sql.identifier(tableName)} t INNER JOIN jobs j ON j.id = t.job_id WHERE t.id = ${id} AND t.org_id = ${orgId} AND j.branch_id = ${branchId} LIMIT 1`,
    );
    return rows.length > 0;
  }
  if (tableName === "payments") {
    const rows = await executeRows(
      tx,
      sql`SELECT p.id FROM payments p INNER JOIN invoices i ON i.id = p.invoice_id INNER JOIN jobs j ON j.id = i.job_id WHERE p.id = ${id} AND p.org_id = ${orgId} AND j.branch_id = ${branchId} LIMIT 1`,
    );
    return rows.length > 0;
  }
  return rowBelongsToOrg(tx, tableName, id, orgId);
}

async function validateReferences(
  tx: Tx,
  orgId: string,
  table: SyncOpTable,
  data: Record<string, unknown>,
  branchId?: string,
) {
  const checks: Array<[string, string, unknown]> = [];
  if (table === "jobs" && data.customerId) checks.push(["customers", "customerId", data.customerId]);
  if (table === "line_items" && data.jobId) checks.push(["jobs", "jobId", data.jobId]);
  if (table === "appointments" && data.jobId) checks.push(["jobs", "jobId", data.jobId]);
  if (table === "appointments" && data.technicianId) checks.push(["users", "technicianId", data.technicianId]);
  if (table === "invoices" && data.jobId) checks.push(["jobs", "jobId", data.jobId]);
  if (table === "estimates" && data.jobId) checks.push(["jobs", "jobId", data.jobId]);
  if (table === "payments" && data.invoiceId) checks.push(["invoices", "invoiceId", data.invoiceId]);

  for (const [referenceTable, field, value] of checks) {
    if (typeof value !== "string" || !(await rowInScope(tx, referenceTable, value, orgId, branchId))) {
      throw new Error(`reference validation failed for ${field}`);
    }
  }
}

async function technicianCanApply(
  tx: Tx,
  orgId: string,
  actor: SyncActor,
  op: SyncOpDTO,
): Promise<string | null> {
  if (actor.role !== "technician") return null;

  if (op.table === "jobs") {
    const rows = await executeRows(
      tx,
      sql`SELECT assigned_to, status FROM jobs WHERE id = ${op.entityId} AND org_id = ${orgId} LIMIT 1`,
    );
    const current = rows[0] as { assigned_to?: string | null; status?: string } | undefined;
    if (!current) return "job not found in this organization";
    if (current.assigned_to !== actor.userId) return "job is not assigned to this technician";
    const next = op.payload.status;
    const valid =
      (current.status === "scheduled" && next === "in_progress") ||
      (current.status === "in_progress" && next === "completed");
    return valid ? null : "invalid technician job transition";
  }

  if (op.table === "line_items") {
    let jobId = op.type === "create" ? op.payload.jobId : undefined;
    if (typeof jobId !== "string") {
      const rows = await executeRows(
        tx,
        sql`SELECT job_id FROM line_items WHERE id = ${op.entityId} AND org_id = ${orgId} LIMIT 1`,
      );
      jobId = (rows[0] as { job_id?: string } | undefined)?.job_id;
    }
    if (typeof jobId !== "string") return "line item job not found in this organization";
    const rows = await executeRows(
      tx,
      sql`SELECT assigned_to FROM jobs WHERE id = ${jobId} AND org_id = ${orgId} LIMIT 1`,
    );
    const assignedTo = (rows[0] as { assigned_to?: string | null } | undefined)?.assigned_to;
    return assignedTo === actor.userId ? null : "line item job is not assigned to this technician";
  }

  return "technician is not permitted to sync this table";
}

/**
 * Create a synced job under an advisory lock, allocating the next per-org
 * work-order number and recording the initial status history row.
 */
async function createJobWithNumber(
  tx: Tx,
  orgId: string,
  entityId: string,
  actor: SyncActor,
  payload: Record<string, unknown>,
): Promise<void> {
  await createJobInOrg(tx, {
    orgId,
    branchId: actor.branchId,
    actorUserId: actor.userId,
    id: entityId,
    values: payload as Parameters<typeof createJobInOrg>[1]["values"],
  });
}

export async function applyOps(
  db: Db,
  orgId: string,
  ops: SyncOpDTO[],
  actor: SyncActor = { role: "owner", userId: "system" },
): Promise<SyncResultDTO[]> {
  const results: SyncResultDTO[] = [];
  for (const op of ops) {
    try {
      const result = await db.transaction(async (tx) => applyOne(tx, orgId, op, actor));
      results.push(result);
    } catch (error) {
      results.push({
        opId: op.opId,
        ok: false,
        error: {
          kind: classifyError(error),
          message: (error as Error).message ?? "unknown",
        },
      });
    }
  }
  return results;
}

async function applyOne(
  tx: unknown,
  orgId: string,
  op: SyncOpDTO,
  actor: SyncActor,
): Promise<SyncResultDTO> {
  const table = TABLES[op.table];
  if (!table) return err(op.opId, "validation", `unknown table: ${op.table}`);
  const database = tx as Tx;

  if (op.type !== "create" && actor.branchId && !(await rowInScope(database, op.table, op.entityId, orgId, actor.branchId))) {
    return err(op.opId, "validation", "not found in this branch");
  }

  const technicianDenial = await technicianCanApply(database, orgId, actor, op);
  if (technicianDenial) return err(op.opId, "validation", technicianDenial);

  if (op.type === "create") {
    const parsed = CREATE_SCHEMAS[op.table].safeParse(op.payload);
    if (!parsed.success) {
      return err(op.opId, "validation", `payload parse: ${parsed.error.issues[0]?.message ?? "invalid"}`);
    }
    await validateReferences(database, orgId, op.table, parsed.data as Record<string, unknown>, actor.branchId);
    if (op.table === "jobs") {
      await createJobWithNumber(database, orgId, op.entityId, actor, parsed.data as Record<string, unknown>);
      return { opId: op.opId, ok: true };
    }
    await database
      .insert(table)
      .values({ id: op.entityId, orgId, ...(parsed.data as Record<string, unknown>) })
      .execute();
    return { opId: op.opId, ok: true };
  }

  if (op.type !== "update" && op.type !== "delete") {
    return err(op.opId, "validation", `unknown op.type: ${op.type}`);
  }
  if (typeof op.baseVersion !== "number") {
    return err(op.opId, "validation", "baseVersion required for update/delete");
  }

  const rows = await executeRows(
    database,
    sql`SELECT version, status FROM ${sql.identifier(op.table)} WHERE id = ${op.entityId} AND org_id = ${orgId} LIMIT 1`,
  );

  if (actor.role === "secretary") {
    return err(op.opId, "fatal", "secretaries cannot sync operations");
  }
  const current = rows[0] as { version?: number; status?: string } | undefined;
  if (!current) return err(op.opId, "validation", "not found in this organization");
  if (Number(current.version) !== op.baseVersion) {
    return conflict(op.opId, Number(current.version));
  }

  if (op.type === "update") {
    const parsed = UPDATE_SCHEMAS[op.table].safeParse(op.payload);
    if (!parsed.success) {
      return err(op.opId, "validation", `payload parse: ${parsed.error.issues[0]?.message ?? "invalid"}`);
    }
    await validateReferences(database, orgId, op.table, parsed.data as Record<string, unknown>, actor.branchId);

    // Lifecycle: enforce the transition matrix for every role (not just
    // technicians) so the offline sync path cannot bypass the state machine.
    if (op.table === "jobs" && parsed.data.status !== undefined) {
      const next = parsed.data.status as string;
      if (next !== current.status && !nextJobStatus(current.status as JobStatus, next as JobStatus, actor.role)) {
        return err(op.opId, "validation", "invalid job status transition");
      }
    }

    const conditions = [
      eq(table.id, op.entityId),
      eq(table.orgId, orgId),
      eq(table.version, op.baseVersion),
    ];
    const branchCondition = jobLinkedBranchPredicate(op.table, table, orgId, actor.branchId);
    if (branchCondition) conditions.push(branchCondition);
    const returned = await database
      .update(table)
      .set(parsed.data as Record<string, unknown>)
      .where(and(...conditions))
      .returning({ version: table.version });
    if (!Array.isArray(returned) || returned.length === 0) {
      const latestRows = await executeRows(
        database,
        sql`SELECT version FROM ${sql.identifier(op.table)} WHERE id = ${op.entityId} AND org_id = ${orgId} LIMIT 1`,
      );
      const latest = latestRows[0] as { version?: number } | undefined;
      return latest
        ? conflict(op.opId, Number(latest.version))
        : err(op.opId, "validation", "not found in this organization");
    }

    if (op.table === "jobs" && parsed.data.status !== undefined) {
      await database
        .insert(dbSchema.jobStatusHistory)
        .values({
          orgId,
          jobId: op.entityId,
          fromStatus: (current.status as JobStatus | null) ?? null,
          toStatus: parsed.data.status as JobStatus,
          changedBy: actor.userId,
          reason: (parsed.data.cancelReason as string | undefined) ?? null,
        })
        .execute();
    }

    return { opId: op.opId, ok: true };
  }

  const conditions = [
    eq(table.id, op.entityId),
    eq(table.orgId, orgId),
    eq(table.version, op.baseVersion),
  ];
  const branchCondition = jobLinkedBranchPredicate(op.table, table, orgId, actor.branchId);
  if (branchCondition) conditions.push(branchCondition);
  const returned = await database
    .delete(table)
    .where(and(...conditions))
    .returning({ version: table.version });
  if (!Array.isArray(returned) || returned.length === 0) {
    // WHY: this used `.execute(...).rows`, which is undefined under postgres-js,
    // so a delete that hit a version conflict threw instead of reporting it.
    const latestRows = await executeRows(
      database,
      sql`SELECT version FROM ${sql.identifier(op.table)} WHERE id = ${op.entityId} AND org_id = ${orgId} LIMIT 1`,
    );
    const latest = latestRows[0] as { version?: number } | undefined;
    return latest
      ? conflict(op.opId, Number(latest.version))
      : err(op.opId, "validation", "not found in this organization");
  }
  return { opId: op.opId, ok: true };
}
