// The persistent sandbox against a real Postgres: owner provisioning with
// sample data, per-person environment choice while others stay in production,
// no record crossing in either direction, simulated side effects, reset and
// disable without touching production.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";

process.env.NODE_ENV = "test";

const { buildServer } = await import("../src/server.js");
for (const name of Object.keys(process.env)) {
  if (/^(SMTP_|ETECH_KEYS_|SMS_)/.test(name)) delete process.env[name];
}
process.env.STRIPE_SECRET_KEY = "sk_test_sandbox_guard_only";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_sandbox_guard_only";
const { runInEnvironment, recentSimulatedEffects } = await import("../src/platform/environment/environment.js");
const { sendEmail, sendSms } = await import("../src/modules/communications/index.js");
const { db, closeDb, orgs, users, identities, customers, jobs, sandboxSettings, invoices } = await import("@nnact/db");
const { and, eq, inArray, sql } = await import("drizzle-orm");

let reachable = false;
try {
  await Promise.race([
    db.execute(sql`select 1 from sandbox_settings limit 1`),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3_000)),
  ]);
  reachable = true;
} catch {
  reachable = false;
}

const app = buildServer();
const ORG = randomUUID();
const people = { owner: randomUUID(), dispatcher: randomUUID(), tech: randomUUID() };
const identityIds: string[] = [];
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
const production = (userId: string, role: string) => app.jwt.sign({ aud: "staff", userId, orgId: ORG, role });
let ownerSandbox = "";
let sandboxOrg = "";

async function names(token: string): Promise<string[]> {
  const res = await app.inject({ method: "GET", url: "/api/customers", headers: bearer(token) });
  assert.equal(res.statusCode, 200, res.body);
  const body = res.json();
  const list = Array.isArray(body) ? body : (body.customers ?? body.items ?? []);
  return list.map((c: { name: string }) => c.name);
}

async function select(token: string, environment: string) {
  return app.inject({ method: "POST", url: "/api/environments/select", headers: bearer(token), payload: { environment } });
}

describe("persistent sandbox", { skip: reachable ? false : "no migrated Postgres in DATABASE_URL" }, () => {
  before(async () => {
    await app.ready();
    await db.insert(orgs).values({ id: ORG, name: "Clim Express" });
    for (const [key, role] of [["owner", "owner"], ["dispatcher", "dispatcher"], ["tech", "technician"]] as const) {
      const [identity] = await db.insert(identities).values({ email: `${key}-${ORG}@t.test`, name: key }).returning();
      identityIds.push(identity!.id);
      await db.insert(users).values({ id: people[key], orgId: ORG, identityId: identity!.id, email: `${key}-${ORG}@t.test`, name: key, role });
    }
    await db.insert(customers).values({ orgId: ORG, name: "Real customer Akwa" });
  });

  after(async () => {
    await app.close();
    const linked = await db.select({ id: orgs.id }).from(orgs).where(eq(orgs.productionOrgId, ORG));
    const all = [ORG, ...linked.map((row) => row.id)];
    await db.delete(jobs).where(inArray(jobs.orgId, all));
    await db.delete(orgs).where(inArray(orgs.id, linked.map((row) => row.id).concat([ORG]).reverse()));
    await db.delete(identities).where(inArray(identities.id, identityIds));
    await closeDb();
  });

  test("only owners turn the sandbox on; it starts with sample data", async () => {
    const denied = await app.inject({ method: "POST", url: "/api/environments/sandbox/enable", headers: bearer(production(people.dispatcher, "dispatcher")) });
    assert.equal(denied.statusCode, 403);
    const res = await app.inject({ method: "POST", url: "/api/environments/sandbox/enable", headers: bearer(production(people.owner, "owner")) });
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(res.json().enabled, true);
    assert.deepEqual(res.json().records, { customers: 5, jobs: 7, invoices: 2 });
    const [settings] = await db.select().from(sandboxSettings).where(eq(sandboxSettings.orgId, ORG));
    sandboxOrg = settings!.sandboxOrgId!;
    const [org] = await db.select().from(orgs).where(eq(orgs.id, sandboxOrg));
    assert.equal(org!.environment, "sandbox");
    assert.equal(org!.productionOrgId, ORG);
  });

  test("each person chooses their environment; production users are not interrupted", async () => {
    const chosen = await select(production(people.owner, "owner"), "sandbox");
    assert.equal(chosen.statusCode, 200, chosen.body);
    assert.equal(chosen.json().environment, "sandbox");
    ownerSandbox = chosen.json().accessToken;
    const me = await app.inject({ method: "GET", url: "/api/environments/me", headers: bearer(ownerSandbox) });
    assert.equal(me.json().current, "sandbox");

    const sandboxNames = await names(ownerSandbox);
    assert.ok(sandboxNames.some((name) => name.includes("(exemple)")));
    assert.ok(!sandboxNames.includes("Real customer Akwa"), "production records never appear in the sandbox");

    const techToken = production(people.tech, "technician");
    const dispatcherToken = production(people.dispatcher, "dispatcher");
    const productionNames = await names(dispatcherToken);
    assert.ok(productionNames.includes("Real customer Akwa"));
    assert.ok(!productionNames.some((name) => name.includes("(exemple)")), "sandbox records never appear in production");
    assert.equal((await app.inject({ method: "GET", url: "/api/branches/me", headers: bearer(techToken) })).statusCode, 200);

    const notAllowed = await select(dispatcherToken, "sandbox");
    assert.equal(notAllowed.statusCode, 403);
    const grant = await app.inject({ method: "PUT", url: `/api/environments/sandbox/access/${people.dispatcher}`, headers: bearer(production(people.owner, "owner")), payload: { allowed: true } });
    assert.equal(grant.statusCode, 200, grant.body);
    const dispatcherSandbox = await select(dispatcherToken, "sandbox");
    assert.equal(dispatcherSandbox.statusCode, 200);
    assert.ok((await names(dispatcherSandbox.json().accessToken)).some((name) => name.includes("(exemple)")));
    assert.ok((await names(dispatcherToken)).includes("Real customer Akwa"), "the production session keeps working at the same time");
  });

  test("a record written in the sandbox stays in the sandbox", async () => {
    const created = await app.inject({ method: "POST", url: "/api/customers", headers: bearer(ownerSandbox), payload: { name: "Training customer" } });
    assert.ok([200, 201].includes(created.statusCode), created.body);
    const [row] = await db.select().from(customers).where(eq(customers.name, "Training customer"));
    assert.equal(row!.orgId, sandboxOrg);
    assert.ok(!(await names(production(people.owner, "owner"))).includes("Training customer"));
    const upload = await app.inject({
      method: "POST",
      url: "/api/sync",
      headers: bearer(ownerSandbox),
      payload: { protocolVersion: 2, context: { environment: "production" }, ops: [{ opId: randomUUID(), type: "create", table: "customers", entityId: randomUUID(), payload: { name: "Wrong place" } }] },
    });
    assert.equal(upload.statusCode, 409, "production work never uploads into the sandbox");
  });

  test("external side effects are simulated, never sent", async () => {
    let transportCalls = 0;
    const transport = { sendMail: async () => { transportCalls += 1; return { messageId: "real", accepted: ["x"] }; } };
    const result = await runInEnvironment({ environment: "sandbox", orgId: sandboxOrg }, async () => {
      await sendSms("237690000000", "Votre technicien arrive");
      return sendEmail({ to: "customer@example.com", subject: "Invoice", text: "x" }, { transport: transport as never, config: { host: "smtp.invalid", port: 587, secure: false, user: "u", pass: "p", from: "f@example.com" } as never });
    });
    assert.equal(transportCalls, 0);
    assert.equal(result?.messageId, "sandbox-simulated");
    assert.ok(recentSimulatedEffects().some((effect) => effect.kind === "sms"));

    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.orgId, sandboxOrg), eq(invoices.status, "sent")));
    const checkout = await app.inject({ method: "POST", url: `/api/invoices/${invoice!.id}/checkout`, headers: bearer(ownerSandbox), payload: {} });
    assert.equal(checkout.statusCode, 409, checkout.body);
    assert.equal(checkout.json().code, "SANDBOX_SIMULATED");

    const activity = await app.inject({ method: "GET", url: "/api/environments/sandbox/activity", headers: bearer(production(people.owner, "owner")) });
    const actions = activity.json().activity.map((item: { action: string }) => item.action);
    assert.ok(actions.includes("sandbox.simulated_effect"));
    assert.ok(actions.includes("sandbox.enabled"));

    const signup = await app.inject({ method: "POST", url: "/api/customer-auth/register", payload: { orgId: sandboxOrg, name: "Real person", email: `real-${ORG}@example.com`, password: "Customer-pass-2026!" } });
    assert.equal(signup.statusCode, 400, "real customers cannot sign up into a sandbox");
  });

  test("a reset replaces the sandbox and leaves production untouched", async () => {
    const productionBefore = await db.select({ id: customers.id }).from(customers).where(eq(customers.orgId, ORG));
    const res = await app.inject({ method: "POST", url: "/api/environments/sandbox/reset", headers: bearer(production(people.owner, "owner")), payload: { sampleData: true } });
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(res.json().resetCount, 1);
    assert.deepEqual(res.json().records, { customers: 5, jobs: 7, invoices: 2 });
    const productionAfter = await db.select({ id: customers.id }).from(customers).where(eq(customers.orgId, ORG));
    assert.deepEqual(productionAfter, productionBefore);
    assert.equal((await db.select().from(customers).where(eq(customers.name, "Training customer"))).length, 0);
    const stale = await app.inject({ method: "GET", url: "/api/customers", headers: bearer(ownerSandbox) });
    assert.equal(stale.statusCode, 401);
    assert.equal(stale.json().code, "SANDBOX_SESSION_INVALID");
    ownerSandbox = (await select(production(people.owner, "owner"), "sandbox")).json().accessToken;
    assert.ok((await names(ownerSandbox)).some((name) => name.includes("(exemple)")));
  });

  test("disabling the sandbox ends sandbox sessions and keeps production working", async () => {
    const res = await app.inject({ method: "POST", url: "/api/environments/sandbox/disable", headers: bearer(production(people.owner, "owner")) });
    assert.equal(res.json().enabled, false);
    assert.equal((await app.inject({ method: "GET", url: "/api/customers", headers: bearer(ownerSandbox) })).statusCode, 401);
    assert.equal((await select(production(people.owner, "owner"), "sandbox")).statusCode, 403);
    assert.ok((await names(production(people.owner, "owner"))).includes("Real customer Akwa"));
    const login = await select(production(people.owner, "owner"), "production");
    assert.equal(login.json().environment, "production");
  });
});
