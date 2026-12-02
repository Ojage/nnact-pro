// Persistent sandbox (docs/adr/0061-environments-as-linked-organizations.md).
//
// The sandbox is a second organization linked to the production one. Every
// query is already scoped by organization, so sandbox and production records
// can never mix. Each person works in the sandbox through a shadow
// membership of the same identity; the owner decides who may, each person
// chooses their own environment, and a reset replaces the sandbox
// organization without touching production.
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import {
  appointments,
  auditEvents,
  branches,
  customers,
  db,
  equipment,
  estimates,
  invoices,
  jobs,
  lineItems,
  orgs,
  payments,
  sandboxSettings,
  users,
} from "@nnact/db";
import type { Queryable } from "@nnact/db";
import { recordAudit } from "../../../platform/audit/audit-log.js";
import { forgetOrgEnvironment } from "../../../platform/environment/environment.js";
import { forgetSandboxSessions } from "../../../platform/environment/session-guard.js";
import { sandboxIdentityFor } from "../../../platform/auth/staff-session.js";
import { sampleDataset } from "../domain/sample-data.js";
import { markStep } from "../../onboarding/index.js";
import type { EnvironmentActor, SandboxActivityDTO, SandboxFailure, SandboxStatusDTO } from "./sandbox.types.js";
export type { EnvironmentActor, EnvironmentChoiceDTO, SandboxActivityDTO, SandboxStatusDTO } from "./sandbox.types.js";

function fail(code: SandboxFailure["code"], errorCode: string, error: string): SandboxFailure {
  return { ok: false, code, error, errorCode };
}

function forgetCaches(...orgIds: Array<string | null | undefined>): void {
  for (const id of orgIds) if (id) forgetOrgEnvironment(id);
  forgetSandboxSessions();
}

async function settingsFor(tx: Queryable, orgId: string) {
  const [row] = await tx.select().from(sandboxSettings).where(eq(sandboxSettings.orgId, orgId)).limit(1);
  return row ?? null;
}

/** The sandbox membership of one production member, created when missing. */
async function ensureShadow(tx: Queryable, sandboxOrgId: string, memberId: string): Promise<string | null> {
  const [person] = await tx.select().from(users).where(eq(users.id, memberId)).limit(1);
  if (!person || person.productionUserId || person.role === "agent") return null;
  const [existing] = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.orgId, sandboxOrgId), eq(users.productionUserId, person.id)))
    .limit(1);
  if (existing) {
    await tx.update(users).set({ active: true, role: person.role, name: person.name }).where(eq(users.id, existing.id));
    return existing.id;
  }
  const [shadow] = await tx
    .insert(users)
    .values({
      orgId: sandboxOrgId,
      identityId: person.identityId,
      productionUserId: person.id,
      // A reserved domain: this address can never receive mail, and the row has no password.
      email: `sandbox-${person.id}@sandbox.invalid`,
      name: person.name,
      role: person.role,
      branchAccess: "all",
      passwordHash: null,
      title: person.title,
    })
    .returning({ id: users.id });
  return shadow!.id;
}

/** Writes the sample dataset into a sandbox organization. Refuses any production organization. */
export async function seedSampleData(tx: Queryable, sandboxOrgId: string): Promise<{ customers: number; jobs: number }> {
  const [org] = await tx.select({ environment: orgs.environment }).from(orgs).where(eq(orgs.id, sandboxOrgId)).limit(1);
  if (org?.environment !== "sandbox") throw new Error("sample data is only ever written to a sandbox organization");
  const data = sampleDataset();
  const [mainBranch] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.orgId, sandboxOrgId), eq(branches.isDefault, true)))
    .limit(1);
  if (!mainBranch) throw new Error("the sandbox has no main branch");
  const [technician] = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.orgId, sandboxOrgId), eq(users.active, true), inArray(users.role, ["technician", "owner"])))
    .orderBy(sql`${users.role} = 'technician' desc`)
    .limit(1);
  const customerIds = new Map<string, string>();
  for (const customer of data.customers) {
    const [row] = await tx
      .insert(customers)
      .values({ orgId: sandboxOrgId, name: customer.name, phone: customer.phone, phoneE164: customer.phone, company: customer.company, address: customer.address, notes: customer.notes })
      .returning({ id: customers.id });
    customerIds.set(customer.key, row!.id);
  }
  for (const item of data.equipment) {
    await tx.insert(equipment).values({
      orgId: sandboxOrgId,
      customerId: customerIds.get(item.customerKey)!,
      type: item.type,
      make: item.make,
      model: item.model,
      capacity: item.capacity,
      serialNumber: item.serialNumber,
    });
  }
  const day = 24 * 60 * 60 * 1000;
  let sequence = 1000;
  let invoiceSequence = 1;
  for (const job of data.jobs) {
    sequence += 1;
    const scheduledAt = job.scheduledInDays === null ? null : new Date(Date.now() + job.scheduledInDays * day);
    const total = job.lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
    const [row] = await tx
      .insert(jobs)
      .values({
        orgId: sandboxOrgId,
        branchId: mainBranch.id,
        customerId: customerIds.get(job.customerKey)!,
        number: `SBX-${sequence}`,
        title: job.title,
        description: job.description,
        status: job.status,
        serviceCategory: job.serviceCategory,
        town: job.town,
        scheduledAt,
        total,
        assignedTo: job.assignToTechnician ? (technician?.id ?? null) : null,
      })
      .returning({ id: jobs.id });
    const jobId = row!.id;
    for (const line of job.lines) {
      await tx.insert(lineItems).values({ orgId: sandboxOrgId, jobId, ...line });
    }
    if (scheduledAt && job.status !== "lead") {
      await tx.insert(appointments).values({
        orgId: sandboxOrgId,
        jobId,
        technicianId: job.assignToTechnician ? (technician?.id ?? null) : null,
        startsAt: scheduledAt,
        endsAt: new Date(scheduledAt.getTime() + 2 * 60 * 60 * 1000),
      });
    }
    if (job.estimate) {
      await tx.insert(estimates).values({ orgId: sandboxOrgId, jobId, number: `SBX-EST-${sequence}`, total, status: "sent" });
    }
    if (job.invoice) {
      const [invoice] = await tx
        .insert(invoices)
        .values({ orgId: sandboxOrgId, jobId, number: `SBX-INV-${String(invoiceSequence++).padStart(4, "0")}`, status: job.invoice.status, total })
        .returning({ id: invoices.id });
      if (job.invoice.paidCash) {
        await tx.insert(payments).values({ orgId: sandboxOrgId, invoiceId: invoice!.id, amount: total, method: "cash", reference: "Simulated sandbox payment" });
      }
    }
  }
  return { customers: data.customers.length, jobs: data.jobs.length };
}

async function createSandboxOrg(tx: Queryable, productionOrgId: string): Promise<string> {
  const [production] = await tx.select().from(orgs).where(eq(orgs.id, productionOrgId)).limit(1);
  if (!production || production.environment !== "production") throw new Error("a sandbox belongs to a production organization");
  const [created] = await tx
    .insert(orgs)
    .values({
      name: `${production.name} (Sandbox)`,
      shortName: production.shortName ? `${production.shortName} SBX` : null,
      environment: "sandbox",
      productionOrgId,
      timezone: production.timezone,
      brandColor: production.brandColor,
      businessSettings: production.businessSettings,
    })
    .returning({ id: orgs.id });
  return created!.id;
}

/** Shadows for everyone allowed in: the owners, plus people the owner granted access. */
async function provisionPeople(tx: Queryable, productionOrgId: string, sandboxOrgId: string): Promise<void> {
  const people = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.orgId, productionOrgId), eq(users.active, true), or(eq(users.role, "owner"), eq(users.sandboxAccess, true))));
  for (const person of people) await ensureShadow(tx, sandboxOrgId, person.id);
}

async function countRecords(orgId: string | null) {
  if (!orgId) return { customers: 0, jobs: 0, invoices: 0 };
  const [row] = await db.execute(sql`SELECT
      (SELECT count(*) FROM customers WHERE org_id = ${orgId})::int AS customers,
      (SELECT count(*) FROM jobs WHERE org_id = ${orgId})::int AS jobs,
      (SELECT count(*) FROM invoices WHERE org_id = ${orgId})::int AS invoices`);
  const record = (row ?? {}) as Record<string, unknown>;
  return { customers: Number(record.customers ?? 0), jobs: Number(record.jobs ?? 0), invoices: Number(record.invoices ?? 0) };
}

export async function sandboxStatus(productionOrgId: string): Promise<SandboxStatusDTO> {
  const settings = await settingsFor(db, productionOrgId);
  const staff = await db
    .select({ id: users.id, name: users.name, role: users.role, sandboxAccess: users.sandboxAccess })
    .from(users)
    .where(and(eq(users.orgId, productionOrgId), eq(users.active, true), sql`${users.role} <> 'agent'`))
    .orderBy(users.name);
  return {
    enabled: Boolean(settings?.enabled),
    provisioned: Boolean(settings?.sandboxOrgId),
    resetCount: settings?.resetCount ?? 0,
    lastResetAt: settings?.lastResetAt?.toISOString() ?? null,
    staff: staff.map((person) => ({ ...person, sandboxAccess: person.role === "owner" || person.sandboxAccess })),
    records: await countRecords(settings?.sandboxOrgId ?? null),
  };
}

export async function enableSandbox(actor: EnvironmentActor): Promise<SandboxStatusDTO> {
  const sandboxOrgId = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`sandbox:${actor.orgId}`}))`);
    const settings = await settingsFor(tx, actor.orgId);
    let target = settings?.sandboxOrgId ?? null;
    const fresh = !target;
    if (!target) target = await createSandboxOrg(tx, actor.orgId);
    await provisionPeople(tx, actor.orgId, target);
    if (fresh) await seedSampleData(tx, target);
    await tx
      .insert(sandboxSettings)
      .values({ orgId: actor.orgId, enabled: true, sandboxOrgId: target, updatedBy: actor.userId })
      .onConflictDoUpdate({ target: sandboxSettings.orgId, set: { enabled: true, sandboxOrgId: target, updatedBy: actor.userId, updatedAt: new Date() } });
    await recordAudit({ orgId: actor.orgId, actorUserId: actor.userId, action: "sandbox.enabled", targetType: "sandbox", targetId: target, details: { created: fresh } }, tx);
    return target;
  });
  forgetCaches(actor.orgId, sandboxOrgId);
  // ONB-06: practising with sample data is part of setup.
  await markStep(actor.orgId, actor.userId, "sandbox", "done");
  return sandboxStatus(actor.orgId);
}

/** Turns the sandbox off for everyone. Its data stays; sandbox sessions end. */
export async function disableSandbox(actor: EnvironmentActor): Promise<SandboxStatusDTO> {
  await db.transaction(async (tx) => {
    await tx.update(sandboxSettings).set({ enabled: false, updatedBy: actor.userId, updatedAt: new Date() }).where(eq(sandboxSettings.orgId, actor.orgId));
    await tx.update(users).set({ preferredEnvironment: "production" }).where(eq(users.orgId, actor.orgId));
    await recordAudit({ orgId: actor.orgId, actorUserId: actor.userId, action: "sandbox.disabled", targetType: "sandbox", targetId: null }, tx);
  });
  forgetCaches(actor.orgId);
  return sandboxStatus(actor.orgId);
}

export async function setSandboxAccess(actor: EnvironmentActor, memberId: string, allowed: boolean): Promise<{ ok: true; status: SandboxStatusDTO } | SandboxFailure> {
  const result = await db.transaction(async (tx) => {
    const [member] = await tx.select().from(users).where(and(eq(users.id, memberId), eq(users.orgId, actor.orgId))).limit(1);
    if (!member || member.productionUserId) return fail(404, "MEMBER_NOT_FOUND", "This person is not a member of your organization.");
    if (member.role === "owner" && !allowed) return fail(400, "OWNER_ALWAYS", "Owners can always use the sandbox.");
    await tx.update(users).set({ sandboxAccess: allowed, ...(allowed ? {} : { preferredEnvironment: "production" as const }) }).where(eq(users.id, member.id));
    const settings = await settingsFor(tx, actor.orgId);
    if (allowed && settings?.sandboxOrgId) await ensureShadow(tx, settings.sandboxOrgId, member.id);
    await recordAudit({ orgId: actor.orgId, actorUserId: actor.userId, action: allowed ? "sandbox.access_granted" : "sandbox.access_revoked", targetType: "user", targetId: member.id }, tx);
    return null;
  });
  if (result) return result;
  forgetCaches();
  return { ok: true, status: await sandboxStatus(actor.orgId) };
}

/**
 * Replaces the sandbox with a fresh one, with or without sample data. Only
 * the linked sandbox organization is deleted; production is never touched.
 */
export async function resetSandbox(actor: EnvironmentActor, withSampleData: boolean): Promise<{ ok: true; status: SandboxStatusDTO } | SandboxFailure> {
  const outcome = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`sandbox:${actor.orgId}`}))`);
    const settings = await settingsFor(tx, actor.orgId);
    if (!settings?.sandboxOrgId) return fail(409, "SANDBOX_NOT_PROVISIONED", "Turn the sandbox on before resetting it.");
    const old = settings.sandboxOrgId;
    const [check] = await tx.select({ environment: orgs.environment, productionOrgId: orgs.productionOrgId }).from(orgs).where(eq(orgs.id, old)).limit(1);
    if (check?.environment !== "sandbox" || check.productionOrgId !== actor.orgId) {
      throw new Error("refusing to reset: the linked organization is not this organization's sandbox");
    }
    // Jobs reference branches with ON DELETE RESTRICT, so they go first.
    await tx.delete(jobs).where(eq(jobs.orgId, old));
    await tx.delete(orgs).where(and(eq(orgs.id, old), eq(orgs.environment, "sandbox")));
    const fresh = await createSandboxOrg(tx, actor.orgId);
    await provisionPeople(tx, actor.orgId, fresh);
    if (withSampleData) await seedSampleData(tx, fresh);
    await tx
      .update(sandboxSettings)
      .set({ sandboxOrgId: fresh, resetCount: sql`${sandboxSettings.resetCount} + 1`, lastResetAt: new Date(), updatedBy: actor.userId, updatedAt: new Date() })
      .where(eq(sandboxSettings.orgId, actor.orgId));
    await recordAudit({ orgId: actor.orgId, actorUserId: actor.userId, action: "sandbox.reset", targetType: "sandbox", targetId: fresh, details: { sampleData: withSampleData } }, tx);
    return { old, fresh };
  });
  if ("ok" in outcome) return outcome;
  forgetCaches(actor.orgId, outcome.old, outcome.fresh);
  return { ok: true, status: await sandboxStatus(actor.orgId) };
}

/** Saves the person's own environment choice. Production is always allowed. */
export async function chooseEnvironment(actor: EnvironmentActor, environment: "production" | "sandbox"): Promise<{ ok: true } | SandboxFailure> {
  if (environment === "sandbox" && !(await sandboxIdentityFor({ id: actor.userId, orgId: actor.orgId, role: actor.role }))) {
    return fail(403, "SANDBOX_UNAVAILABLE", "The sandbox is not available to you. Ask the owner to turn it on and give you access.");
  }
  await db.update(users).set({ preferredEnvironment: environment }).where(eq(users.id, actor.userId));
  await recordAudit({ orgId: actor.orgId, actorUserId: actor.userId, action: `environment.selected.${environment}`, targetType: "user", targetId: actor.userId });
  forgetSandboxSessions();
  return { ok: true };
}

export async function sandboxActivity(productionOrgId: string): Promise<SandboxActivityDTO[]> {
  const settings = await settingsFor(db, productionOrgId);
  const conditions = [and(eq(auditEvents.orgId, productionOrgId), sql`(${auditEvents.action} LIKE 'sandbox.%' OR ${auditEvents.action} LIKE 'environment.%')`)];
  if (settings?.sandboxOrgId) conditions.push(eq(auditEvents.orgId, settings.sandboxOrgId));
  const rows = await db.select().from(auditEvents).where(or(...conditions)).orderBy(desc(auditEvents.createdAt)).limit(100);
  return rows.map((row) => ({ at: row.createdAt.toISOString(), action: row.action, targetType: row.targetType, targetId: row.targetId, details: row.details }));
}
