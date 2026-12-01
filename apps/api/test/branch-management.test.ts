// ONB-03 against a real Postgres: owners create and manage branches, assign
// staff and managers, and branch access holds against hand-built requests.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";

process.env.NODE_ENV = "test";

const { buildServer } = await import("../src/server.js");
const { db, closeDb, orgs, users, customers, branches, branchMemberships, jobs, auditEvents } = await import("@nnact/db");
const { and, eq, sql } = await import("drizzle-orm");

let reachable = false;
try {
  await Promise.race([
    db.execute(sql`select code from branches limit 1`),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3_000)),
  ]);
  reachable = true;
} catch {
  reachable = false;
}

const ORG = randomUUID();
const OTHER = randomUUID();
const ids = { owner: randomUUID(), dispatcher: randomUUID(), tech: randomUUID(), allTech: randomUUID(), otherOwner: randomUUID(), customer: randomUUID() };
const app = buildServer();
const session = (userId: string, role: string, orgId = ORG) => ({
  authorization: `Bearer ${app.jwt.sign({ aud: "staff", userId, orgId, role })}`,
});
const suffix = ORG.slice(0, 6);
let mainPublic = "";
let yaounde = "";
let southJob = "";

describe("branch management", { skip: reachable ? false : "no migrated Postgres in DATABASE_URL" }, () => {
  before(async () => {
    await app.ready();
    await db.insert(orgs).values([{ id: ORG, name: "Multi-branch org" }, { id: OTHER, name: "Other branch org" }]);
    await db.insert(users).values([
      { id: ids.owner, orgId: ORG, email: `o-${ORG}@t.test`, name: "Owner", role: "owner" },
      { id: ids.dispatcher, orgId: ORG, email: `d-${ORG}@t.test`, name: "Brigitte", role: "dispatcher", branchAccess: "specific" },
      { id: ids.tech, orgId: ORG, email: `t-${ORG}@t.test`, name: "Paul", role: "technician", branchAccess: "specific" },
      { id: ids.allTech, orgId: ORG, email: `a-${ORG}@t.test`, name: "Alice", role: "technician" },
      { id: ids.otherOwner, orgId: OTHER, email: `x-${ORG}@t.test`, name: "Other", role: "owner" },
    ]);
    const [main] = await db.select().from(branches).where(eq(branches.orgId, ORG));
    mainPublic = main!.publicId;
    await db.insert(customers).values({ id: ids.customer, orgId: ORG, name: "Hotel Akwa" });
    const [job] = await db.insert(jobs).values({ orgId: ORG, branchId: main!.id, customerId: ids.customer, title: "Main branch cold room" }).returning();
    southJob = job!.id;
  });

  after(async () => {
    await app.close();
    await db.delete(jobs).where(eq(jobs.orgId, ORG));
    await db.delete(orgs).where(eq(orgs.id, ORG));
    await db.delete(orgs).where(eq(orgs.id, OTHER));
    await closeDb();
  });

  test("an owner creates a branch with details, a manager and staff", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/branches",
      headers: session(ids.owner, "owner"),
      payload: {
        name: "Yaoundé",
        code: "yde-01",
        address: "Rue 1.750, Bastos",
        city: "Yaoundé",
        latitude: 3.8667,
        longitude: 11.5167,
        phone: "+237 699 00 00 00",
        managerUserId: ids.dispatcher,
        staffUserIds: [ids.tech, ids.allTech],
      },
    });
    assert.equal(res.statusCode, 201, res.body);
    const branch = res.json();
    yaounde = branch.id;
    assert.equal(branch.code, "YDE-01");
    assert.equal(branch.status, "active");
    assert.equal(branch.manager.name, "Brigitte");
    assert.equal(branch.isDefault, false);

    const detail = await app.inject({ method: "GET", url: `/api/branches/${yaounde}`, headers: session(ids.owner, "owner") });
    const names = detail.json().staff.map((s: { name: string }) => s.name).sort();
    assert.deepEqual(names, ["Alice", "Brigitte", "Owner", "Paul"]);
    const memberships = await db.select().from(branchMemberships).where(eq(branchMemberships.userId, ids.allTech));
    assert.equal(memberships.length, 0, "all-branch staff need no membership");

    const again = await app.inject({ method: "POST", url: "/api/branches", headers: session(ids.owner, "owner"), payload: { name: "yaoundé" } });
    assert.equal(again.statusCode, 200, "creating the same name twice is idempotent");
    const codeClash = await app.inject({ method: "POST", url: "/api/branches", headers: session(ids.owner, "owner"), payload: { name: "Garoua", code: "YDE-01" } });
    assert.equal(codeClash.statusCode, 409);
    const notOwner = await app.inject({ method: "POST", url: "/api/branches", headers: session(ids.dispatcher, "dispatcher"), payload: { name: "Sneaky" } });
    assert.equal(notOwner.statusCode, 403);
    const audit = await db.select().from(auditEvents).where(and(eq(auditEvents.orgId, ORG), eq(auditEvents.action, "branch.created")));
    assert.equal(audit.length, 1);
  });

  test("branch-specific staff cannot reach another branch's records", async () => {
    const lists = await app.inject({ method: "GET", url: "/api/branches", headers: session(ids.dispatcher, "dispatcher") });
    assert.deepEqual(lists.json().branches.map((b: { id: string }) => b.id), [yaounde]);
    const hidden = await app.inject({ method: "GET", url: `/api/branches/${mainPublic}`, headers: session(ids.dispatcher, "dispatcher") });
    assert.equal(hidden.statusCode, 404);
    const jobsList = await app.inject({ method: "GET", url: `/api/jobs?branch=${mainPublic}`, headers: session(ids.dispatcher, "dispatcher") });
    assert.equal(jobsList.statusCode, 403);
    const direct = await app.inject({ method: "GET", url: `/api/jobs/${southJob}?branch=${yaounde}`, headers: session(ids.dispatcher, "dispatcher") });
    assert.equal(direct.statusCode, 404);
    const patch = await app.inject({ method: "PATCH", url: `/api/jobs/${southJob}?branch=${yaounde}`, headers: session(ids.dispatcher, "dispatcher"), payload: { title: "Hijacked" } });
    assert.ok([403, 404].includes(patch.statusCode), patch.body);
    const [job] = await db.select({ title: jobs.title }).from(jobs).where(eq(jobs.id, southJob));
    assert.equal(job!.title, "Main branch cold room");
    const summary = await app.inject({ method: "GET", url: "/api/branches/summary", headers: session(ids.dispatcher, "dispatcher") });
    assert.deepEqual(summary.json().branches.map((b: { branchId: string }) => b.branchId), [yaounde]);
  });

  test("owners see every branch and cross-branch figures", async () => {
    const summary = await app.inject({ method: "GET", url: "/api/branches/summary", headers: session(ids.owner, "owner") });
    const rows = summary.json().branches;
    assert.deepEqual(rows.map((b: { branchId: string }) => b.branchId), [mainPublic, yaounde]);
    assert.equal(rows[0].openJobs, 1);
    const tech = await app.inject({ method: "GET", url: "/api/branches/summary", headers: session(ids.tech, "technician") });
    assert.equal(tech.statusCode, 403);
  });

  test("staff assignment changes and deactivation are enforced", async () => {
    const removed = await app.inject({ method: "POST", url: `/api/branches/${yaounde}/staff`, headers: session(ids.owner, "owner"), payload: { remove: [ids.tech] } });
    assert.equal(removed.statusCode, 200, removed.body);
    const techBranches = await app.inject({ method: "GET", url: "/api/branches/me", headers: session(ids.tech, "technician") });
    assert.deepEqual(techBranches.json().branches, []);
    const stranger = await app.inject({ method: "POST", url: `/api/branches/${yaounde}/staff`, headers: session(ids.owner, "owner"), payload: { add: [ids.otherOwner] } });
    assert.equal(stranger.statusCode, 400, "people from another organization cannot be assigned");

    const off = await app.inject({ method: "PATCH", url: `/api/branches/${yaounde}`, headers: session(ids.owner, "owner"), payload: { status: "inactive" } });
    assert.equal(off.json().status, "inactive");
    const dispatcherView = await app.inject({ method: "GET", url: "/api/branches/me", headers: session(ids.dispatcher, "dispatcher") });
    assert.deepEqual(dispatcherView.json().branches, []);
    const ownerView = await app.inject({ method: "GET", url: "/api/branches", headers: session(ids.owner, "owner") });
    assert.equal(ownerView.json().branches.find((b: { id: string }) => b.id === yaounde).status, "inactive");
    const mainOff = await app.inject({ method: "PATCH", url: `/api/branches/${mainPublic}`, headers: session(ids.owner, "owner"), payload: { status: "inactive" } });
    assert.equal(mainOff.statusCode, 400);
  });

  test("another organization cannot see or change these branches", async () => {
    const view = await app.inject({ method: "GET", url: `/api/branches/${yaounde}`, headers: session(ids.otherOwner, "owner", OTHER) });
    assert.equal(view.statusCode, 404);
    const patch = await app.inject({ method: "PATCH", url: `/api/branches/${yaounde}`, headers: session(ids.otherOwner, "owner", OTHER), payload: { name: "Taken over" } });
    assert.equal(patch.statusCode, 404);
    const own = await app.inject({ method: "GET", url: "/api/branches", headers: session(ids.otherOwner, "owner", OTHER) });
    assert.equal(own.json().branches.length, 1);
  });
});
