// Sync protocol v2 against a real Postgres: exactly-once push, conflicts kept
// for review, safe rebase, causal order, bucket pulls with cursors, branch and
// organization isolation, and the device health beacon.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";

process.env.NODE_ENV = "test";

const { buildServer } = await import("../src/server.js");
const { db, closeDb, orgs, users, customers, branches, branchMemberships, jobs, syncConflicts, auditEvents } = await import("@nnact/db");
const { and, eq, sql } = await import("drizzle-orm");

let reachable = false;
try {
  await Promise.race([
    db.execute(sql`select 1 from sync_changes limit 1`),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3_000)),
  ]);
  reachable = true;
} catch {
  reachable = false;
}

const ORG = randomUUID();
const OTHER = randomUUID();
const ids = {
  owner: randomUUID(),
  dispatcher: randomUUID(),
  northOnly: randomUUID(),
  tech: randomUUID(),
  tech2: randomUUID(),
  otherOwner: randomUUID(),
  customer: randomUUID(),
};
const pub = { north: `vn${ORG.slice(0, 8)}`, south: `vs${ORG.slice(0, 8)}` };
const branchIds = { main: "", north: "", south: "" };
let mainPublic = "";
const app = buildServer();
const session = (userId: string, role: string, orgId = ORG) => ({
  authorization: `Bearer ${app.jwt.sign({ aud: "staff", userId, orgId, role })}`,
});

async function push(userId: string, role: string, ops: unknown[], context: Record<string, unknown> = {}) {
  const res = await app.inject({
    method: "POST",
    url: "/api/sync",
    headers: session(userId, role),
    payload: { protocolVersion: 2, context: { deviceId: "test-device-1", ...context }, ops },
  });
  return res;
}

async function jobVersion(id: string) {
  const [row] = await db.select({ version: jobs.version }).from(jobs).where(eq(jobs.id, id));
  return row!.version;
}

async function pullAll(userId: string, role: string, bucket: string, start?: string) {
  let after = start;
  const changes: Array<{ table: string; entityId: string; op: string; reason?: string; row?: Record<string, unknown> }> = [];
  for (let page = 0; page < 50; page++) {
    const query = new URLSearchParams({ bucket, limit: "2", deviceId: "test-device-1", ...(after ? { after } : {}) });
    const res = await app.inject({ method: "GET", url: `/api/sync/pull?${query}`, headers: session(userId, role) });
    assert.equal(res.statusCode, 200, res.body);
    const body = res.json();
    changes.push(...body.changes);
    after = body.cursor;
    if (!body.hasMore) break;
  }
  return { changes, cursor: after! };
}

/**
 * Pulls until `seen` holds. Changes become visible only once every older
 * transaction on the server has finished, and other test files run in
 * parallel against the same database.
 */
async function pullUntil(
  userId: string,
  role: string,
  bucket: string,
  start: string | undefined,
  seen: (changes: Awaited<ReturnType<typeof pullAll>>["changes"]) => boolean,
) {
  let last = await pullAll(userId, role, bucket, start);
  for (let attempt = 0; attempt < 50 && !seen(last.changes); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    last = await pullAll(userId, role, bucket, start);
  }
  return last;
}

describe("sync protocol v2", { skip: reachable ? false : "no migrated Postgres in DATABASE_URL" }, () => {
  before(async () => {
    await app.ready();
    await db.insert(orgs).values([
      { id: ORG, name: "Sync v2 org" },
      { id: OTHER, name: "Other sync org" },
    ]);
    await db.insert(users).values([
      { id: ids.owner, orgId: ORG, email: `o-${ORG}@t.test`, name: "Owner", role: "owner" },
      { id: ids.dispatcher, orgId: ORG, email: `d-${ORG}@t.test`, name: "Dispatcher", role: "dispatcher" },
      { id: ids.northOnly, orgId: ORG, email: `n-${ORG}@t.test`, name: "North dispatcher", role: "dispatcher", branchAccess: "specific" },
      { id: ids.tech, orgId: ORG, email: `t-${ORG}@t.test`, name: "Tech", role: "technician" },
      { id: ids.tech2, orgId: ORG, email: `t2-${ORG}@t.test`, name: "Tech 2", role: "technician" },
      { id: ids.otherOwner, orgId: OTHER, email: `oo-${ORG}@t.test`, name: "Other owner", role: "owner" },
    ]);
    const [main] = await db.select().from(branches).where(eq(branches.orgId, ORG));
    branchIds.main = main!.id;
    mainPublic = main!.publicId;
    const [north] = await db.insert(branches).values({ orgId: ORG, publicId: pub.north, name: "North" }).returning();
    const [south] = await db.insert(branches).values({ orgId: ORG, publicId: pub.south, name: "South" }).returning();
    branchIds.north = north!.id;
    branchIds.south = south!.id;
    await db.insert(branchMemberships).values({ userId: ids.northOnly, branchId: branchIds.north });
    await db.insert(customers).values({ id: ids.customer, orgId: ORG, name: "Sync customer" });
  });

  after(async () => {
    await app.close();
    await db.delete(jobs).where(eq(jobs.orgId, ORG));
    await db.delete(orgs).where(eq(orgs.id, ORG));
    await db.delete(orgs).where(eq(orgs.id, OTHER));
    await closeDb();
  });

  test("an accepted op is applied exactly once, however often it is resent", async () => {
    const opId = randomUUID();
    const entityId = randomUUID();
    const op = { opId, type: "create", table: "jobs", entityId, payload: { customerId: ids.customer, title: "Once only" } };
    const first = await push(ids.owner, "owner", [op], { branchPublicId: pub.north });
    assert.equal(first.statusCode, 200, first.body);
    assert.equal(first.json().results[0].status, "accepted");
    assert.equal(first.json().results[0].version, 1);
    assert.equal(first.json().environment, "production");

    for (let i = 0; i < 3; i++) {
      const again = await push(ids.owner, "owner", [op], { branchPublicId: pub.north });
      assert.equal(again.json().results[0].status, "duplicate");
      assert.equal(again.json().results[0].ok, true);
    }
    const rows = await db.select().from(jobs).where(eq(jobs.id, entityId));
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.branchId, branchIds.north);

    const reused = await push(ids.owner, "owner", [{ ...op, entityId: randomUUID() }], { branchPublicId: pub.north });
    assert.equal(reused.json().results[0].status, "rejected");
  });

  test("a stale edit becomes a review item with both versions, never last-write-wins", async () => {
    const [job] = await db.insert(jobs).values({ orgId: ORG, branchId: branchIds.north, customerId: ids.customer, title: "Original", status: "scheduled", assignedTo: ids.tech }).returning();
    await db.update(jobs).set({ title: "Dispatcher title" }).where(eq(jobs.id, job!.id));
    const opId = randomUUID();
    const op = { opId, type: "update", table: "jobs", entityId: job!.id, baseVersion: 1, payload: { title: "Offline title" } };
    const res = await push(ids.dispatcher, "dispatcher", [op], { branchPublicId: pub.north });
    const result = res.json().results[0];
    assert.equal(result.status, "conflict", res.body);
    assert.equal(result.conflict.currentVersion, 2);
    assert.deepEqual(result.conflict.conflictingFields, ["title"]);
    assert.ok(result.conflict.conflictId);

    const [title] = await db.select({ title: jobs.title }).from(jobs).where(eq(jobs.id, job!.id));
    assert.equal(title!.title, "Dispatcher title");
    const [review] = await db.select().from(syncConflicts).where(eq(syncConflicts.id, result.conflict.conflictId));
    assert.equal(review!.clientPayload.title, "Offline title");
    assert.equal(review!.serverRow?.title, "Dispatcher title");

    const again = await push(ids.dispatcher, "dispatcher", [op], { branchPublicId: pub.north });
    assert.equal(again.json().results[0].conflict.conflictId, result.conflict.conflictId);
    const count = await db.select().from(syncConflicts).where(eq(syncConflicts.opId, opId));
    assert.equal(count.length, 1);
  });

  test("a stale edit is rebased only when the server did not touch its fields or guard fields", async () => {
    const [job] = await db.insert(jobs).values({ orgId: ORG, branchId: branchIds.north, customerId: ids.customer, title: "Rebase me", status: "scheduled", assignedTo: ids.tech, description: "old" }).returning();
    await db.update(jobs).set({ title: "Renamed by office" }).where(eq(jobs.id, job!.id));
    const baseValues = { description: "old", status: "scheduled", assignedTo: ids.tech, scheduledAt: null, customerId: ids.customer, total: 0 };
    const res = await push(ids.dispatcher, "dispatcher", [
      { opId: randomUUID(), type: "update", table: "jobs", entityId: job!.id, baseVersion: 1, baseValues, payload: { description: "new notes" } },
    ], { branchPublicId: pub.north });
    assert.equal(res.json().results[0].status, "accepted", res.body);
    const [row] = await db.select().from(jobs).where(eq(jobs.id, job!.id));
    assert.equal(row!.description, "new notes");
    assert.equal(row!.title, "Renamed by office");

    await db.update(jobs).set({ status: "in_progress" }).where(eq(jobs.id, job!.id));
    const blocked = await push(ids.dispatcher, "dispatcher", [
      { opId: randomUUID(), type: "update", table: "jobs", entityId: job!.id, baseVersion: row!.version, baseValues: { ...baseValues, description: "new notes" }, payload: { description: "newer" } },
    ], { branchPublicId: pub.north });
    assert.equal(blocked.json().results[0].status, "conflict", blocked.body);
  });

  test("a technician's offline work on a job reassigned meanwhile goes to review", async () => {
    const [job] = await db.insert(jobs).values({ orgId: ORG, branchId: branchIds.main, customerId: ids.customer, title: "Reassigned", status: "in_progress", assignedTo: ids.tech }).returning();
    await db.update(jobs).set({ assignedTo: ids.tech2 }).where(eq(jobs.id, job!.id));
    const version = await jobVersion(job!.id);
    const res = await push(ids.tech, "technician", [
      { opId: randomUUID(), type: "update", table: "jobs", entityId: job!.id, baseVersion: version, payload: { status: "completed" } },
    ]);
    const result = res.json().results[0];
    assert.equal(result.status, "conflict", res.body);
    assert.equal(result.conflict.reason, "reassigned");
  });

  test("an op waits for the ops it depends on", async () => {
    const jobOp = { opId: randomUUID(), type: "create", table: "jobs", entityId: randomUUID(), payload: { customerId: ids.customer, title: "Parent" } };
    const lineOp = {
      opId: randomUUID(),
      type: "create",
      table: "line_items",
      entityId: randomUUID(),
      dependsOn: [jobOp.opId],
      payload: { jobId: jobOp.entityId, description: "Gas refill", quantity: 1, unitPrice: 15000 },
    };
    const early = await push(ids.owner, "owner", [lineOp], { branchPublicId: pub.north });
    assert.equal(early.json().results[0].status, "deferred");
    const both = await push(ids.owner, "owner", [jobOp, lineOp], { branchPublicId: pub.north });
    assert.deepEqual(both.json().results.map((r: { status: string }) => r.status), ["accepted", "accepted"]);
  });

  test("sandbox work is never accepted into a production session", async () => {
    const res = await push(ids.owner, "owner", [
      { opId: randomUUID(), type: "create", table: "customers", entityId: randomUUID(), payload: { name: "Sandbox only" } },
    ], { environment: "sandbox" });
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().code, "SYNC_ENVIRONMENT_MISMATCH");
  });

  test("reviewers resolve conflicts; the device's resend then reads as settled", async () => {
    const [job] = await db.insert(jobs).values({ orgId: ORG, branchId: branchIds.north, customerId: ids.customer, title: "Resolve me" }).returning();
    await db.update(jobs).set({ title: "Server title" }).where(eq(jobs.id, job!.id));
    const op = { opId: randomUUID(), type: "update", table: "jobs", entityId: job!.id, baseVersion: 1, payload: { title: "Client title" } };
    const conflictId = (await push(ids.dispatcher, "dispatcher", [op], { branchPublicId: pub.north })).json().results[0].conflict.conflictId;

    const techList = await app.inject({ method: "GET", url: "/api/sync/conflicts", headers: session(ids.tech, "technician") });
    assert.equal(techList.statusCode, 403);
    const list = await app.inject({ method: "GET", url: "/api/sync/conflicts", headers: session(ids.dispatcher, "dispatcher") });
    assert.ok(list.json().conflicts.some((c: { id: string }) => c.id === conflictId));

    const otherOrg = await app.inject({ method: "POST", url: `/api/sync/conflicts/${conflictId}/resolve`, headers: session(ids.otherOwner, "owner", OTHER), payload: { decision: "apply_client" } });
    assert.equal(otherOrg.statusCode, 404);

    const resolved = await app.inject({ method: "POST", url: `/api/sync/conflicts/${conflictId}/resolve`, headers: session(ids.dispatcher, "dispatcher"), payload: { decision: "apply_client", note: "Technician was on site" } });
    assert.equal(resolved.statusCode, 200, resolved.body);
    const [row] = await db.select({ title: jobs.title }).from(jobs).where(eq(jobs.id, job!.id));
    assert.equal(row!.title, "Client title");
    const twice = await app.inject({ method: "POST", url: `/api/sync/conflicts/${conflictId}/resolve`, headers: session(ids.dispatcher, "dispatcher"), payload: { decision: "keep_server" } });
    assert.equal(twice.statusCode, 409);

    const resend = await push(ids.dispatcher, "dispatcher", [op], { branchPublicId: pub.north });
    assert.equal(resend.json().results[0].status, "duplicate");
    const audit = await db.select().from(auditEvents).where(and(eq(auditEvents.orgId, ORG), eq(auditEvents.action, "sync.conflict.resolved")));
    assert.equal(audit.length, 1);
  });

  test("branch buckets download a snapshot, then only new changes", async () => {
    const first = await pullAll(ids.owner, "owner", `branch:${pub.south}`);
    assert.equal(first.changes.length, 0);
    const [job] = await db.insert(jobs).values({ orgId: ORG, branchId: branchIds.south, customerId: ids.customer, title: "South work" }).returning();
    const next = await pullUntil(ids.owner, "owner", `branch:${pub.south}`, first.cursor, (changes) => changes.some((c) => c.entityId === job!.id));
    assert.ok(next.changes.some((c) => c.table === "jobs" && c.entityId === job!.id && c.op === "upsert"));
    assert.equal(next.changes.find((c) => c.entityId === job!.id)!.row!.trackingTokenHash, undefined);
    const quiet = await pullAll(ids.owner, "owner", `branch:${pub.south}`, next.cursor);
    assert.equal(quiet.changes.length, 0);

    await db.delete(jobs).where(eq(jobs.id, job!.id));
    const gone = await pullUntil(ids.owner, "owner", `branch:${pub.south}`, quiet.cursor, (changes) => changes.some((c) => c.entityId === job!.id));
    assert.ok(gone.changes.some((c) => c.entityId === job!.id && c.op === "delete"));

    const snapshot = await pullAll(ids.owner, "owner", `branch:${pub.north}`);
    assert.ok(snapshot.changes.filter((c) => c.table === "jobs").length >= 3);
    assert.ok(snapshot.changes.some((c) => c.table === "customers" && c.entityId === ids.customer));
  });

  test("bucket access follows branch access, role and organization", async () => {
    const denied = await app.inject({ method: "GET", url: `/api/sync/pull?bucket=branch:${pub.south}`, headers: session(ids.northOnly, "dispatcher") });
    assert.equal(denied.statusCode, 403);
    const allowed = await app.inject({ method: "GET", url: `/api/sync/pull?bucket=branch:${pub.north}`, headers: session(ids.northOnly, "dispatcher") });
    assert.equal(allowed.statusCode, 200);
    const techBranch = await app.inject({ method: "GET", url: `/api/sync/pull?bucket=branch:${mainPublic}`, headers: session(ids.tech, "technician") });
    assert.equal(techBranch.statusCode, 403);
    const otherTech = await app.inject({ method: "GET", url: `/api/sync/pull?bucket=tech:${ids.tech2}`, headers: session(ids.tech, "technician") });
    assert.equal(otherTech.statusCode, 403);
    const crossOrg = await app.inject({ method: "GET", url: `/api/sync/pull?bucket=branch:${pub.north}`, headers: session(ids.otherOwner, "owner", OTHER) });
    assert.equal(crossOrg.statusCode, 403);
    const badCursor = await app.inject({ method: "GET", url: `/api/sync/pull?bucket=branch:${pub.north}&after=c.x.1`, headers: session(ids.owner, "owner") });
    assert.equal(badCursor.statusCode, 400);
  });

  test("a technician's route follows assignment, including reassignment away", async () => {
    const start = await pullAll(ids.tech2, "technician", `tech:${ids.tech2}`);
    const [job] = await db.insert(jobs).values({ orgId: ORG, branchId: branchIds.main, customerId: ids.customer, title: "Route job", status: "scheduled", assignedTo: ids.tech2 }).returning();
    const assigned = await pullUntil(ids.tech2, "technician", `tech:${ids.tech2}`, start.cursor, (changes) => changes.some((c) => c.entityId === job!.id));
    assert.ok(assigned.changes.some((c) => c.entityId === job!.id && c.op === "upsert"));
    assert.ok(assigned.changes.some((c) => c.table === "customers" && c.entityId === ids.customer));

    await db.update(jobs).set({ assignedTo: ids.tech }).where(eq(jobs.id, job!.id));
    const moved = await pullUntil(ids.tech2, "technician", `tech:${ids.tech2}`, assigned.cursor, (changes) => changes.some((c) => c.entityId === job!.id));
    const tombstone = moved.changes.find((c) => c.entityId === job!.id);
    assert.equal(tombstone?.op, "delete");
    assert.equal(tombstone?.reason, "out_of_scope");
    const gained = await pullUntil(ids.tech, "technician", `tech:${ids.tech}`, undefined, (changes) => changes.some((c) => c.entityId === job!.id));
    assert.ok(gained.changes.some((c) => c.entityId === job!.id && c.op === "upsert"));
  });

  test("devices report health to their own organization only", async () => {
    const beacon = await app.inject({
      method: "POST",
      url: "/api/sync/devices/health",
      headers: session(ids.tech, "technician"),
      payload: { deviceId: "phone-42", platform: "android", appVersion: "1.4.0", pendingOps: 3, deadLetterOps: 0, conflictOps: 1, oldestPendingAt: new Date().toISOString() },
    });
    assert.equal(beacon.statusCode, 204);
    const techView = await app.inject({ method: "GET", url: "/api/sync/devices", headers: session(ids.tech, "technician") });
    assert.equal(techView.statusCode, 403);
    const ownerView = await app.inject({ method: "GET", url: "/api/sync/devices", headers: session(ids.owner, "owner") });
    const device = ownerView.json().devices.find((d: { deviceId: string }) => d.deviceId === "phone-42");
    assert.equal(device.pendingOps, 3);
    const otherView = await app.inject({ method: "GET", url: "/api/sync/devices", headers: session(ids.otherOwner, "owner", OTHER) });
    assert.equal(otherView.json().devices.some((d: { deviceId: string }) => d.deviceId === "phone-42"), false);
  });
});
