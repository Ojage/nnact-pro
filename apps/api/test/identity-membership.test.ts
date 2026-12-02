// The identity and membership model against a real Postgres: one person in
// two organizations with different roles and branch access, nothing visible
// across the boundary, invitations to an existing identity, adding a company
// under an existing identity, and memberships that lose access at once.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";

process.env.NODE_ENV = "test";

const { buildServer } = await import("../src/server.js");
for (const name of Object.keys(process.env)) {
  if (/^(SMTP_|ETECH_KEYS_|SMS_)/.test(name)) delete process.env[name];
}
const { forgetSandboxSessions } = await import("../src/platform/environment/session-guard.js");
const { db, closeDb, orgs, users, branches, customers, jobs, identities, businessRegistrations } = await import("@nnact/db");
const { and, eq, inArray, sql } = await import("drizzle-orm");

let reachable = false;
try {
  await Promise.race([
    db.execute(sql`select 1 from identities limit 1`),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3_000)),
  ]);
  reachable = true;
} catch {
  reachable = false;
}

const app = buildServer();
const n = randomBytes(3).readUIntBE(0, 3).toString().padStart(8, "0");
const phone = `2376${n}`;
const password = "Two-companies-2026!";
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
const createdOrgs: string[] = [];
let identityId = "";
let orgA = "";
let tokenA = "";
let orgB = "";
let bOwnerToken = "";
let jobInA = "";

async function register(businessName: string, ownerPhone: string, email?: string) {
  const key = randomBytes(24).toString("base64url");
  const start = await app.inject({ method: "POST", url: "/api/onboarding/registrations", payload: { registrationKey: key, businessName, ownerName: "Pauline Mbarga", phone: ownerPhone, email, password } });
  assert.equal(start.statusCode, 201, start.body);
  const done = await app.inject({ method: "POST", url: "/api/onboarding/registrations/complete", payload: { registrationKey: key, code: start.json().devCode } });
  assert.equal(done.statusCode, 201, done.body);
  createdOrgs.push(done.json().org.id);
  return done.json();
}

describe("identity and membership", { skip: reachable ? false : "no migrated Postgres in DATABASE_URL" }, () => {
  before(async () => {
    await app.ready();
  });

  after(async () => {
    await app.close();
    if (createdOrgs.length) {
      await db.delete(jobs).where(inArray(jobs.orgId, createdOrgs));
      await db.delete(orgs).where(inArray(orgs.id, createdOrgs));
    }
    await db.delete(businessRegistrations).where(sql`${businessRegistrations.identityId} IN (SELECT id FROM identities WHERE phone IN (${phone}, ${`2377${n}`}))`);
    await db.delete(identities).where(inArray(identities.phone, [phone, `2377${n}`]));
    await closeDb();
  });

  test("registration creates one identity and an owner membership", async () => {
    const a = await register(`Froid A ${n}`, phone);
    orgA = a.org.id;
    tokenA = a.accessToken;
    identityId = a.identityId;
    assert.ok(identityId);
    const [identity] = await db.select().from(identities).where(eq(identities.id, identityId));
    assert.equal(identity!.phone, phone);
    assert.equal(identity!.email, null);
    const [member] = await db.select().from(users).where(eq(users.orgId, orgA));
    assert.equal(member!.identityId, identityId);
    assert.equal(member!.role, "owner");
    const [customer] = await db.insert(customers).values({ orgId: orgA, name: "Secret customer of A" }).returning();
    const [job] = await db.insert(jobs).values({ orgId: orgA, customerId: customer!.id, title: "A's job" }).returning();
    jobInA = job!.id;

    const again = await app.inject({ method: "POST", url: "/api/onboarding/registrations", payload: { registrationKey: randomBytes(24).toString("base64url"), businessName: "Second", ownerName: "Pauline", phone, password } });
    assert.equal(again.statusCode, 409);
    assert.equal(again.json().code, "SIGN_IN_REQUIRED", "an existing person signs in instead of creating a second account");
  });

  test("an existing identity accepts an invitation into another organization", async () => {
    const b = await register(`Clim B ${n}`, `2377${n}`, `owner-b-${n}@example.com`);
    orgB = b.org.id;
    bOwnerToken = b.accessToken;
    const [annex] = await db.insert(branches).values({ orgId: orgB, publicId: `annex${n}`, name: "Annexe" }).returning();
    const invite = await app.inject({ method: "POST", url: "/api/invitations", headers: bearer(bOwnerToken), payload: { role: "technician", phone, branchAccess: "specific", branchIds: [annex!.publicId] } });
    assert.equal(invite.statusCode, 201, invite.body);
    const token = new URL(invite.json().acceptUrl).hash.replace("#token=", "");
    const preview = await app.inject({ method: "POST", url: "/api/invitations/preview", payload: { token } });
    assert.equal(preview.json().existingAccount, true);

    const wrong = await app.inject({ method: "POST", url: "/api/invitations/accept", payload: { token, password: "not-my-password-at-all" } });
    assert.equal(wrong.statusCode, 403);
    const accepted = await app.inject({ method: "POST", url: "/api/invitations/accept", payload: { token, password } });
    assert.equal(accepted.statusCode, 201, accepted.body);
    assert.equal(accepted.json().identityId, identityId);
    assert.equal(accepted.json().user.role, "technician");
    assert.equal(accepted.json().orgId, orgB);
    const memberships = await db.select().from(users).where(eq(users.identityId, identityId));
    assert.equal(memberships.length, 2);
    assert.equal((await db.select().from(identities).where(eq(identities.phone, phone))).length, 1, "no second identity");
  });

  test("sign-in asks which organization when there are several, and each keeps its own role and branches", async () => {
    const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { phone, password } });
    assert.equal(login.statusCode, 200, login.body);
    const body = login.json();
    assert.equal(body.organizationRequired, true);
    assert.equal(body.accessToken, undefined, "no session until an organization is chosen");
    const roles = Object.fromEntries(body.memberships.map((m: { org: { id: string }; role: string }) => [m.org.id, m.role]));
    assert.deepEqual(roles, { [orgA]: "owner", [orgB]: "technician" });

    const membershipB = body.memberships.find((m: { org: { id: string } }) => m.org.id === orgB).membershipId;
    const chosen = await app.inject({ method: "POST", url: "/api/auth/select-organization", payload: { selectionToken: body.selectionToken, membershipId: membershipB } });
    assert.equal(chosen.statusCode, 200, chosen.body);
    const tokenB = chosen.json().accessToken;
    assert.equal(chosen.json().orgId, orgB);

    const branchesB = await app.inject({ method: "GET", url: "/api/branches/me", headers: bearer(tokenB) });
    assert.deepEqual(branchesB.json().branches.map((b: { name: string }) => b.name), ["Annexe"]);
    const crossJob = await app.inject({ method: "GET", url: `/api/jobs/${jobInA}`, headers: bearer(tokenB) });
    assert.ok([403, 404].includes(crossJob.statusCode), "nothing from organization A is visible in B");
    const crossCustomers = await app.inject({ method: "GET", url: "/api/customers", headers: bearer(tokenB) });
    assert.ok(!crossCustomers.body.includes("Secret customer of A"));
    const ownerOnly = await app.inject({ method: "POST", url: "/api/branches", headers: bearer(tokenB), payload: { name: "Not allowed" } });
    assert.equal(ownerOnly.statusCode, 403, "the owner role in A grants nothing in B");

    const foreign = await app.inject({ method: "POST", url: "/api/auth/select-organization", payload: { selectionToken: body.selectionToken, membershipId: randomUUID() } });
    assert.equal(foreign.statusCode, 403);

    const list = await app.inject({ method: "GET", url: "/api/auth/memberships", headers: bearer(tokenB) });
    assert.equal(list.json().memberships.length, 2);
    const membershipA = body.memberships.find((m: { org: { id: string } }) => m.org.id === orgA).membershipId;
    const switched = await app.inject({ method: "POST", url: "/api/auth/switch-organization", headers: bearer(tokenB), payload: { membershipId: membershipA } });
    assert.equal(switched.json().user.role, "owner");
    assert.equal(switched.json().orgId, orgA);

    const direct = await app.inject({ method: "POST", url: "/api/auth/login", payload: { phone, password, membershipId: membershipB } });
    assert.equal(direct.json().orgId, orgB);
  });

  test("a signed-in person adds a company under the same identity, once", async () => {
    const key = randomBytes(24).toString("base64url");
    const payload = { registrationKey: key, businessName: `Solaire C ${n}`, locale: "fr" };
    const [first, second] = await Promise.all([
      app.inject({ method: "POST", url: "/api/onboarding/organizations", headers: bearer(tokenA), payload }),
      app.inject({ method: "POST", url: "/api/onboarding/organizations", headers: bearer(tokenA), payload }),
    ]);
    assert.equal(first.statusCode, 201, first.body);
    assert.equal(second.statusCode, 201, second.body);
    assert.equal(first.json().org.id, second.json().org.id);
    createdOrgs.push(first.json().org.id);
    assert.equal((await db.select().from(orgs).where(eq(orgs.name, payload.businessName))).length, 1);
    assert.equal(first.json().branch.name, "Main Branch");
    assert.equal(first.json().identityId, identityId);
    const anonymous = await app.inject({ method: "POST", url: "/api/onboarding/organizations", payload: { ...payload, registrationKey: randomBytes(24).toString("base64url") } });
    assert.equal(anonymous.statusCode, 401);
  });

  test("a revoked membership or a changed role loses access immediately", async () => {
    const [membershipB] = await db.select().from(users).where(and(eq(users.orgId, orgB), eq(users.identityId, identityId)));
    const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { phone, password, membershipId: membershipB!.id } });
    const tokenB = login.json().accessToken;
    assert.equal((await app.inject({ method: "GET", url: "/api/branches/me", headers: bearer(tokenB) })).statusCode, 200);

    await db.update(users).set({ role: "dispatcher" }).where(eq(users.id, membershipB!.id));
    forgetSandboxSessions();
    const stale = await app.inject({ method: "GET", url: "/api/branches/me", headers: bearer(tokenB) });
    assert.equal(stale.statusCode, 401);
    assert.equal(stale.json().code, "SESSION_REVOKED");

    const fresh = (await app.inject({ method: "POST", url: "/api/auth/login", payload: { phone, password, membershipId: membershipB!.id } })).json().accessToken;
    await db.update(users).set({ active: false }).where(eq(users.id, membershipB!.id));
    forgetSandboxSessions();
    assert.equal((await app.inject({ method: "GET", url: "/api/branches/me", headers: bearer(fresh) })).statusCode, 401);
    const stillA = await app.inject({ method: "GET", url: "/api/branches/me", headers: bearer(tokenA) });
    assert.equal(stillA.statusCode, 200, "the other membership is unaffected");
    const relogin = await app.inject({ method: "POST", url: "/api/auth/login", payload: { phone, password } });
    assert.equal(relogin.json().organizationRequired, true, "the remaining memberships are still offered");
    assert.ok(!relogin.json().memberships.some((m: { org: { id: string } }) => m.org.id === orgB));
  });
});
