import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";

process.env.NODE_ENV = "test";

const { buildServer } = await import("../src/server.js");
const { db, closeDb, orgs, users, customers, branches, branchMemberships, jobs } = await import("@nnact/db");
const { eq, sql } = await import("drizzle-orm");

let reachable = false;
try {
  await Promise.race([
    db.execute(sql`select 1 from jobs limit 1`),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3_000)),
  ]);
  reachable = true;
} catch {
  reachable = false;
}

const ORG = randomUUID();
const ids = {
  owner: randomUUID(),
  limited: randomUUID(),
  customer: randomUUID(),
};
const publicIds = {
  north: `n${ORG.replace(/-/g, "").slice(0, 8)}`,
  south: `s${ORG.replace(/-/g, "").slice(0, 8)}`,
};
const idsOf = { north: "", south: "", main: "" };
const jobIds = { north: "", south: "" };
const app = buildServer();
const session = (userId: string, role: string) => ({
  authorization: `Bearer ${app.jwt.sign({ aud: "staff", userId, orgId: ORG, role })}`,
});

describe("branch-scoped operations", { skip: reachable ? false : "no migrated Postgres in DATABASE_URL" }, () => {
  before(async () => {
    await app.ready();
    await db.insert(orgs).values({ id: ORG, name: "Branch scope org", shortName: "BSCOPE" });
    await db.insert(users).values([
      { id: ids.owner, orgId: ORG, email: `o-${ORG}@t.test`, name: "Owner", role: "owner" },
      {
        id: ids.limited,
        orgId: ORG,
        email: `l-${ORG}@t.test`,
        name: "Limited",
        role: "dispatcher",
        branchAccess: "specific",
      },
    ]);
    const [main] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(eq(branches.orgId, ORG))
      .limit(1);
    const [north] = await db
      .insert(branches)
      .values({ orgId: ORG, publicId: publicIds.north, name: "North", isDefault: false })
      .returning();
    const [south] = await db
      .insert(branches)
      .values({ orgId: ORG, publicId: publicIds.south, name: "South", isDefault: false })
      .returning();
    idsOf.main = main!.id;
    idsOf.north = north!.id;
    idsOf.south = south!.id;
    await db.insert(branchMemberships).values({ userId: ids.limited, branchId: idsOf.north });
    await db.insert(customers).values({ id: ids.customer, orgId: ORG, name: "Branch customer" });
    const inserted = await db
      .insert(jobs)
      .values([
        { orgId: ORG, branchId: idsOf.main, customerId: ids.customer, title: "Main job" },
        { orgId: ORG, branchId: idsOf.north, customerId: ids.customer, title: "North job" },
        { orgId: ORG, branchId: idsOf.south, customerId: ids.customer, title: "South job" },
      ])
      .returning({ id: jobs.id, title: jobs.title });
    jobIds.north = inserted.find((job) => job.title === "North job")!.id;
    jobIds.south = inserted.find((job) => job.title === "South job")!.id;
  });

  after(async () => {
    await app.close();
    await db.delete(jobs).where(eq(jobs.orgId, ORG));
    await db.delete(orgs).where(eq(orgs.id, ORG));
    await closeDb();
  });

  test("job lists and details respect the requested branch", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/jobs?branch=${publicIds.north}`,
      headers: session(ids.owner, "owner"),
    });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json().map((job: { title: string }) => job.title), ["North job"]);

    const crossBranch = await app.inject({
      method: "GET",
      url: `/api/jobs/${jobIds.north}?branch=${publicIds.south}`,
      headers: session(ids.owner, "owner"),
    });
    assert.equal(crossBranch.statusCode, 404);
  });

  test("specific-access users cannot select branches outside their membership", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/jobs?branch=${publicIds.south}`,
      headers: session(ids.limited, "dispatcher"),
    });
    assert.equal(res.statusCode, 403);
  });

  test("job creation stamps the server-resolved branch and ignores body branch hints", async () => {
    const branchId = randomUUID();
    const res = await app.inject({
      method: "POST",
      url: `/api/jobs?branch=${publicIds.south}`,
      headers: session(ids.owner, "owner"),
      payload: {
        customerId: ids.customer,
        title: "Created in South",
        branchId,
      },
    });
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().branchId, idsOf.south);
  });

  test("sync v2 echoes resolved scope and rejects organization spoofing", async () => {
    const opId = randomUUID();
    const entityId = randomUUID();
    const res = await app.inject({
      method: "POST",
      url: "/api/sync",
      headers: session(ids.owner, "owner"),
      payload: {
        protocolVersion: 2,
        context: { branchPublicId: publicIds.north, deviceId: "desk-1" },
        ops: [
          {
            opId,
            type: "create",
            table: "jobs",
            entityId,
            payload: { customerId: ids.customer, title: "Synced north job" },
          },
        ],
      },
    });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.protocolVersion, 2);
    assert.equal(body.scope.branchPublicId, publicIds.north);
    assert.equal(body.scope.deviceId, "desk-1");
    assert.equal(body.results[0].status, "accepted", JSON.stringify(body));

    const spoof = await app.inject({
      method: "POST",
      url: "/api/sync",
      headers: session(ids.owner, "owner"),
      payload: {
        protocolVersion: 2,
        context: { orgId: randomUUID() },
        ops: [
          {
            opId: randomUUID(),
            type: "create",
            table: "jobs",
            entityId: randomUUID(),
            payload: { customerId: ids.customer, title: "Spoofed org job" },
          },
        ],
      },
    });
    assert.equal(spoof.statusCode, 403);
  });
});
