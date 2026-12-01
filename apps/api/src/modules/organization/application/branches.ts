// ONB-03: branch creation and management. Branches live inside one
// organization; access is 'all' branches or specific memberships, always
// checked on the server. Writes are owner-only (platform authorization).
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { branchMemberships, branches, db, users } from "@nnact/db";
import type { Branch, Queryable } from "@nnact/db";
import { normalizeBranchCode } from "@nnact/shared";
import type { BranchDetailDTO, BranchStaffDTO, BranchSummaryDTO } from "@nnact/shared";
import { recordAudit } from "../../../platform/audit/audit-log.js";
import { branchesForUser } from "../../../platform/tenancy/branches-access.js";
import { executeSql } from "./sql.js";
import type { BranchActor, BranchFailure, BranchFields, CreateBranchInput } from "./branches.types.js";
export type { BranchActor, BranchFields, CreateBranchInput } from "./branches.types.js";

function fail(code: BranchFailure["code"], errorCode: string, error: string): BranchFailure {
  return { ok: false, code, error, errorCode };
}

async function staffCounts(orgId: string): Promise<Map<string, number>> {
  const rows = await executeSql(
    db,
    sql`SELECT b.id,
          (SELECT count(*) FROM users u WHERE u.org_id = ${orgId} AND u.active AND u.production_user_id IS NULL AND (u.branch_access = 'all' OR u.role = 'owner'))
          + (SELECT count(*) FROM branch_memberships m JOIN users u ON u.id = m.user_id WHERE m.branch_id = b.id AND u.active AND u.branch_access = 'specific' AND u.role <> 'owner') AS staff
        FROM branches b WHERE b.org_id = ${orgId}`,
  );
  return new Map(rows.map((row) => [String(row.id), Number(row.staff ?? 0)]));
}

async function toDetail(row: Branch, counts: Map<string, number>): Promise<BranchDetailDTO> {
  const [manager] = row.managerUserId
    ? await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, row.managerUserId)).limit(1)
    : [];
  return {
    id: row.publicId,
    name: row.name,
    code: row.code,
    isDefault: row.isDefault,
    status: row.status,
    address: row.address,
    city: row.city,
    latitude: row.latitude,
    longitude: row.longitude,
    phone: row.phone,
    email: row.email,
    manager: manager ?? null,
    settings: row.settings,
    staffCount: counts.get(row.id) ?? 0,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Branches the actor may see, with details. */
export async function listBranchDetails(actor: BranchActor): Promise<BranchDetailDTO[]> {
  const visible = new Set((await branchesForUser(actor.orgId, actor.userId, actor.role)).map((branch) => branch.id));
  const rows = await db.select().from(branches).where(eq(branches.orgId, actor.orgId)).orderBy(asc(branches.name));
  const counts = await staffCounts(actor.orgId);
  const out: BranchDetailDTO[] = [];
  for (const row of rows) if (visible.has(row.publicId)) out.push(await toDetail(row, counts));
  return out.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

export async function getBranchDetail(actor: BranchActor, publicId: string): Promise<{ ok: true; branch: BranchDetailDTO; staff: BranchStaffDTO[] } | BranchFailure> {
  const visible = (await branchesForUser(actor.orgId, actor.userId, actor.role)).some((branch) => branch.id === publicId);
  const [row] = await db.select().from(branches).where(and(eq(branches.orgId, actor.orgId), eq(branches.publicId, publicId))).limit(1);
  if (!row || !visible) return fail(404, "BRANCH_NOT_FOUND", "branch not found");
  const staffRows = await executeSql(
    db,
    sql`SELECT u.id, u.name, u.role, u.branch_access FROM users u
        WHERE u.org_id = ${actor.orgId} AND u.active AND u.production_user_id IS NULL
          AND (u.role = 'owner' OR u.branch_access = 'all'
               OR EXISTS (SELECT 1 FROM branch_memberships m WHERE m.user_id = u.id AND m.branch_id = ${row.id}))
        ORDER BY u.name`,
  );
  const staff: BranchStaffDTO[] = staffRows.map((user) => ({
    id: String(user.id),
    name: String(user.name),
    role: String(user.role),
    branchAccess: user.branch_access === "specific" && user.role !== "owner" ? "specific" : "all",
  }));
  return { ok: true, branch: await toDetail(row, await staffCounts(actor.orgId)), staff };
}

async function validManager(tx: Queryable, orgId: string, userId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.orgId, orgId), eq(users.active, true), sql`${users.role} IN ('owner', 'dispatcher', 'secretary')`))
    .limit(1);
  return Boolean(row);
}

/** Gives a specific-access person membership of a branch. All-access people already have it. */
async function grant(tx: Queryable, orgId: string, branchId: string, userIds: string[]): Promise<number> {
  if (!userIds.length) return 0;
  const specific = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.orgId, orgId), inArray(users.id, userIds), eq(users.branchAccess, "specific"), sql`${users.role} <> 'owner'`));
  if (specific.length) {
    await tx.insert(branchMemberships).values(specific.map((user) => ({ userId: user.id, branchId }))).onConflictDoNothing();
  }
  return specific.length;
}

function cleanFields(input: BranchFields): { values: Partial<typeof branches.$inferInsert>; error?: BranchFailure } {
  const values: Partial<typeof branches.$inferInsert> = {};
  if (input.name !== undefined) values.name = input.name.trim();
  if (input.code !== undefined) {
    if (input.code === null || input.code === "") values.code = null;
    else {
      const code = normalizeBranchCode(input.code);
      if (!code) return { values, error: fail(400, "INVALID_CODE", "Use 2 to 12 letters, digits or dashes for the branch code.") };
      values.code = code;
    }
  }
  for (const key of ["address", "city", "phone", "email"] as const) {
    if (input[key] !== undefined) values[key] = input[key]?.trim() || null;
  }
  if (input.latitude !== undefined) values.latitude = input.latitude;
  if (input.longitude !== undefined) values.longitude = input.longitude;
  if (input.settings !== undefined) values.settings = input.settings;
  if (input.status !== undefined) values.status = input.status;
  return { values };
}

async function codeTaken(tx: Queryable, orgId: string, code: string, exceptId?: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.orgId, orgId), sql`lower(${branches.code}) = lower(${code})`, exceptId ? sql`${branches.id} <> ${exceptId}` : sql`true`))
    .limit(1);
  return Boolean(row);
}

export async function createBranch(actor: BranchActor, input: CreateBranchInput): Promise<{ ok: true; created: boolean; branch: BranchDetailDTO } | BranchFailure> {
  const { values, error } = cleanFields(input);
  if (error) return error;
  const name = input.name.trim();
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${actor.orgId} || ':branch:' || lower(${name})))`);
    const [existing] = await tx.select().from(branches).where(and(eq(branches.orgId, actor.orgId), sql`lower(${branches.name}) = lower(${name})`)).limit(1);
    if (existing) return { created: false as const, row: existing };
    if (values.code && (await codeTaken(tx, actor.orgId, values.code))) return fail(409, "CODE_TAKEN", "Another branch already uses this code.");
    if (input.managerUserId && !(await validManager(tx, actor.orgId, input.managerUserId))) {
      return fail(400, "INVALID_MANAGER", "The manager must be an active owner, dispatcher or secretary of your organization.");
    }
    const [row] = await tx
      .insert(branches)
      .values({
        ...values,
        orgId: actor.orgId,
        name,
        publicId: sql<string>`nnact_new_branch_public_id(${name})`,
        isDefault: false,
        managerUserId: input.managerUserId ?? null,
      })
      .returning();
    const people = Array.from(new Set([...(input.staffUserIds ?? []), ...(input.managerUserId ? [input.managerUserId] : [])]));
    const granted = await grant(tx, actor.orgId, row!.id, people);
    await recordAudit(
      { orgId: actor.orgId, actorUserId: actor.userId, action: "branch.created", targetType: "branch", targetId: row!.publicId, details: { name, code: values.code ?? null, staffGranted: granted, manager: input.managerUserId ?? null } },
      tx,
    );
    return { created: true as const, row: row! };
  });
  if ("ok" in result) return result;
  return { ok: true, created: result.created, branch: await toDetail(result.row, await staffCounts(actor.orgId)) };
}

export async function updateBranch(actor: BranchActor, publicId: string, input: BranchFields): Promise<{ ok: true; branch: BranchDetailDTO } | BranchFailure> {
  const { values, error } = cleanFields(input);
  if (error) return error;
  const result = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(branches).where(and(eq(branches.orgId, actor.orgId), eq(branches.publicId, publicId))).for("update").limit(1);
    if (!row) return fail(404, "BRANCH_NOT_FOUND", "branch not found");
    if (row.isDefault && values.status === "inactive") return fail(400, "DEFAULT_BRANCH", "The main branch cannot be deactivated.");
    if (values.code && (await codeTaken(tx, actor.orgId, values.code, row.id))) return fail(409, "CODE_TAKEN", "Another branch already uses this code.");
    if (values.name && values.name.toLowerCase() !== row.name.toLowerCase()) {
      const [clash] = await tx.select({ id: branches.id }).from(branches).where(and(eq(branches.orgId, actor.orgId), sql`lower(${branches.name}) = lower(${values.name})`)).limit(1);
      if (clash) return fail(409, "NAME_TAKEN", "Another branch already has this name.");
    }
    if (input.managerUserId !== undefined) {
      if (input.managerUserId && !(await validManager(tx, actor.orgId, input.managerUserId))) {
        return fail(400, "INVALID_MANAGER", "The manager must be an active owner, dispatcher or secretary of your organization.");
      }
      values.managerUserId = input.managerUserId;
      if (input.managerUserId) await grant(tx, actor.orgId, row.id, [input.managerUserId]);
    }
    const [updated] = await tx
      .update(branches)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(branches.id, row.id))
      .returning();
    await recordAudit(
      { orgId: actor.orgId, actorUserId: actor.userId, action: values.status && values.status !== row.status ? `branch.${values.status === "active" ? "activated" : "deactivated"}` : "branch.updated", targetType: "branch", targetId: row.publicId, details: { fields: Object.keys(values) } },
      tx,
    );
    return updated!;
  });
  if ("ok" in result) return result;
  return { ok: true, branch: await toDetail(result, await staffCounts(actor.orgId)) };
}

/** Adds or removes specific-access staff from one branch. */
export async function changeBranchStaff(actor: BranchActor, publicId: string, add: string[], remove: string[]): Promise<{ ok: true } | BranchFailure> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ id: branches.id }).from(branches).where(and(eq(branches.orgId, actor.orgId), eq(branches.publicId, publicId))).limit(1);
    if (!row) return fail(404, "BRANCH_NOT_FOUND", "branch not found");
    const everyone = Array.from(new Set([...add, ...remove]));
    if (everyone.length) {
      const known = await tx.select({ id: users.id }).from(users).where(and(eq(users.orgId, actor.orgId), inArray(users.id, everyone)));
      if (known.length !== everyone.length) return fail(400, "UNKNOWN_USER", "One of these people is not in your organization.");
    }
    // Adding someone with all-branch access narrows nothing; switch them to specific access first.
    const granted = await grant(tx, actor.orgId, row.id, add);
    if (remove.length) {
      await tx.delete(branchMemberships).where(and(eq(branchMemberships.branchId, row.id), inArray(branchMemberships.userId, remove)));
    }
    await recordAudit(
      { orgId: actor.orgId, actorUserId: actor.userId, action: "branch.staff_changed", targetType: "branch", targetId: publicId, details: { added: granted, removed: remove.length } },
      tx,
    );
    return { ok: true as const };
  });
}

/** Branch-level figures; one row per branch the actor may see (cross-branch for owners and all-access staff). */
export async function branchSummaries(actor: BranchActor): Promise<BranchSummaryDTO[]> {
  const visible = (await branchesForUser(actor.orgId, actor.userId, actor.role)).map((branch) => branch.id);
  if (!visible.length) return [];
  const list = sql.join(visible.map((id) => sql`${id}`), sql`, `);
  const rows = await executeSql(
    db,
    sql`SELECT b.public_id, b.name, b.status,
          (SELECT count(*) FROM jobs j WHERE j.branch_id = b.id AND j.status IN ('lead', 'scheduled', 'in_progress')) AS open_jobs,
          (SELECT count(*) FROM jobs j WHERE j.branch_id = b.id AND j.status = 'completed' AND j.updated_at > now() - interval '30 days') AS completed_jobs,
          (SELECT coalesce(sum(i.total), 0) FROM invoices i JOIN jobs j ON j.id = i.job_id WHERE j.branch_id = b.id AND i.status IN ('sent', 'paid')) AS invoiced,
          (SELECT coalesce(sum(p.amount), 0) FROM payments p JOIN invoices i ON i.id = p.invoice_id JOIN jobs j ON j.id = i.job_id WHERE j.branch_id = b.id) AS paid
        FROM branches b WHERE b.org_id = ${actor.orgId} AND b.public_id IN (${list})
        ORDER BY b.is_default DESC, b.name`,
  );
  return rows.map((row) => ({
    branchId: String(row.public_id),
    name: String(row.name),
    status: row.status === "inactive" ? "inactive" : "active",
    openJobs: Number(row.open_jobs ?? 0),
    completedJobs30d: Number(row.completed_jobs ?? 0),
    invoicedTotal: Number(row.invoiced ?? 0),
    paidTotal: Number(row.paid ?? 0),
  }));
}
