// ONB-01 and ONB-02 against a real Postgres: self-service registration with a
// Main Branch and an owner, idempotent under retries, and staff invitations
// bound to one organization with server-enforced roles and branch access.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";

process.env.NODE_ENV = "test";

const { buildServer } = await import("../src/server.js");
// The server loads the repository .env on import. Tests must never reach a
// real SMS or email provider, so drop their settings after that load.
for (const name of Object.keys(process.env)) {
  if (/^(SMTP_|ETECH_KEYS_|SMS_)/.test(name)) delete process.env[name];
}
const { db, closeDb, orgs, users, branches, branchMemberships, staffInvitations, businessRegistrations, auditEvents } = await import("@nnact/db");
const { and, eq, inArray, sql } = await import("drizzle-orm");

let reachable = false;
try {
  await Promise.race([
    db.execute(sql`select 1 from business_registrations limit 1`),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3_000)),
  ]);
  reachable = true;
} catch {
  reachable = false;
}

const app = buildServer();
const createdOrgs: string[] = [];
const unique = randomBytes(3).readUIntBE(0, 3).toString().padStart(8, "0");
const phone = `2376${unique}`;
const key = randomBytes(24).toString("base64url");
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
let ownerToken = "";
let orgId = "";
let mainBranch = "";

describe("onboarding", { skip: reachable ? false : "no migrated Postgres in DATABASE_URL" }, () => {
  before(async () => {
    await app.ready();
  });

  after(async () => {
    await app.close();
    if (createdOrgs.length) await db.delete(orgs).where(inArray(orgs.id, createdOrgs));
    await db.delete(businessRegistrations).where(eq(businessRegistrations.phone, phone));
    await closeDb();
  });

  test("an owner registers, verifies and gets an organization with its Main Branch", async () => {
    const body = {
      registrationKey: key,
      businessName: `Froid Express ${unique}`,
      ownerName: "Awa Ngono",
      phone: `+${phone}`,
      password: "Correct-horse-42!",
      locale: "fr",
      businessInfo: { city: "Douala", trades: ["refrigeration", "hvac"] },
    };
    const start = await app.inject({ method: "POST", url: "/api/onboarding/registrations", payload: body });
    assert.equal(start.statusCode, 201, start.body);
    const started = start.json();
    assert.equal(started.status, "pending_verification");
    assert.equal(started.channel, "phone");
    assert.match(started.maskedTarget, /^\+237 ••• •• \d{3}$/);
    assert.match(started.devCode, /^\d{6}$/);

    const again = await app.inject({ method: "POST", url: "/api/onboarding/registrations", payload: body });
    assert.equal(again.statusCode, 200);
    assert.equal(again.json().registrationId, started.registrationId);

    const resumed = await app.inject({ method: "POST", url: "/api/onboarding/registrations/resume", payload: { registrationKey: key } });
    assert.equal(resumed.json().status, "pending_verification");

    const wrong = await app.inject({ method: "POST", url: "/api/onboarding/registrations/complete", payload: { registrationKey: key, code: started.devCode === "000000" ? "111111" : "000000" } });
    assert.equal(wrong.statusCode, 400);
    assert.equal((await db.select().from(orgs).where(eq(orgs.name, body.businessName))).length, 0, "no company before verification");

    // Three taps on a weak connection: one company.
    const completions = await Promise.all(
      [0, 1, 2].map(() => app.inject({ method: "POST", url: "/api/onboarding/registrations/complete", payload: { registrationKey: key, code: started.devCode } })),
    );
    for (const res of completions) assert.equal(res.statusCode, 201, res.body);
    const done = completions[0]!.json();
    assert.equal(new Set(completions.map((res) => res.json().org.id)).size, 1);
    const created = await db.select().from(orgs).where(eq(orgs.name, body.businessName));
    assert.equal(created.length, 1);
    orgId = created[0]!.id;
    createdOrgs.push(orgId);
    assert.equal(created[0]!.timezone, "Africa/Douala");
    assert.equal(created[0]!.environment, "production");

    assert.equal(done.branch.name, "Main Branch");
    mainBranch = done.branch.publicId;
    const orgBranches = await db.select().from(branches).where(eq(branches.orgId, orgId));
    assert.equal(orgBranches.length, 1);
    assert.equal(orgBranches[0]!.isDefault, true);

    const [owner] = await db.select().from(users).where(eq(users.orgId, orgId));
    assert.equal(owner!.role, "owner");
    assert.equal(owner!.phone, phone);
    assert.ok(owner!.phoneVerifiedAt);
    assert.equal(owner!.email, `p${phone}@phone-only.invalid`);
    assert.equal(done.user.role, "owner");
    assert.equal(done.environment, "production");
    assert.equal(done.onboarding.steps.find((s: { id: string }) => s.id === "account").status, "done");
    ownerToken = done.accessToken;

    const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { phone: `0${phone.slice(3)}`.replace(/^0/, ""), password: body.password } });
    assert.equal(login.statusCode, 200, login.body);

    const me = await app.inject({ method: "GET", url: "/api/branches/me", headers: bearer(ownerToken) });
    assert.equal(me.json().branches[0].name, "Main Branch");
    const audit = await db.select().from(auditEvents).where(and(eq(auditEvents.orgId, orgId), eq(auditEvents.action, "org.registered")));
    assert.equal(audit.length, 1);
  });

  test("the same phone cannot register a second company", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/onboarding/registrations",
      payload: { registrationKey: randomBytes(24).toString("base64url"), businessName: "Copy", ownerName: "Someone Else", phone, password: "Another-horse-42!" },
    });
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().code, "SIGN_IN_REQUIRED");
  });

  test("the owner completes or postpones setup", async () => {
    const step = await app.inject({ method: "PUT", url: "/api/onboarding/steps/working_hours", headers: bearer(ownerToken), payload: { status: "done" } });
    assert.equal(step.statusCode, 200);
    assert.equal(step.json().completedCount, 2);
    const later = await app.inject({ method: "PATCH", url: "/api/onboarding/state", headers: bearer(ownerToken), payload: { status: "postponed" } });
    assert.equal(later.json().status, "postponed");
    const unknown = await app.inject({ method: "PUT", url: "/api/onboarding/steps/hack", headers: bearer(ownerToken), payload: { status: "done" } });
    assert.equal(unknown.statusCode, 404);
  });

  test("owners invite staff with a role and branch access; the server enforces both", async () => {
    const [north] = await db.insert(branches).values({ orgId, publicId: `on${unique}`, name: "Bonaberi" }).returning();
    const dispatcherId = randomUUID();
    await db.insert(users).values({ id: dispatcherId, orgId, email: `disp-${unique}@t.test`, name: "Dispatcher", role: "dispatcher" });
    const dispatcherToken = app.jwt.sign({ aud: "staff", userId: dispatcherId, orgId, role: "dispatcher" });

    const payload = { name: "Jean Tech", role: "technician", phone: `2376${String(Number(unique) + 1).padStart(8, "0")}`, branchAccess: "specific", branchIds: [north!.publicId], locale: "fr" };
    const forbidden = await app.inject({ method: "POST", url: "/api/invitations", headers: bearer(dispatcherToken), payload });
    assert.equal(forbidden.statusCode, 403);

    const created = await app.inject({ method: "POST", url: "/api/invitations", headers: bearer(ownerToken), payload });
    assert.equal(created.statusCode, 201, created.body);
    const invite = created.json();
    assert.equal(invite.invitation.state, "pending");
    assert.equal(invite.invitation.role, "technician");
    assert.deepEqual(invite.invitation.branchIds, [north!.publicId]);
    assert.ok(["sms", "manual"].includes(invite.delivery));
    const token = new URL(invite.acceptUrl).hash.replace("#token=", "");
    assert.ok(token.length >= 32);
    const [stored] = await db.select().from(staffInvitations).where(eq(staffInvitations.id, invite.invitation.id));
    assert.notEqual(stored!.tokenHash, token, "only a hash is stored");

    const duplicate = await app.inject({ method: "POST", url: "/api/invitations", headers: bearer(ownerToken), payload });
    assert.equal(duplicate.statusCode, 409);

    const preview = await app.inject({ method: "POST", url: "/api/invitations/preview", payload: { token } });
    assert.equal(preview.statusCode, 200);
    assert.deepEqual(preview.json().branchNames, ["Bonaberi"]);

    const spoof = await app.inject({ method: "POST", url: "/api/invitations/accept", payload: { token, password: "Field-work-2026!", orgId: randomUUID() } });
    assert.equal(spoof.statusCode, 400, "an organization id is never accepted from the client");

    const accepted = await app.inject({ method: "POST", url: "/api/invitations/accept", payload: { token, password: "Field-work-2026!" } });
    assert.equal(accepted.statusCode, 201, accepted.body);
    const tech = accepted.json();
    assert.equal(tech.user.role, "technician");
    assert.equal(tech.orgId, orgId);
    const [techRow] = await db.select().from(users).where(eq(users.id, tech.user.id));
    assert.equal(techRow!.branchAccess, "specific");
    const memberships = await db.select().from(branchMemberships).where(eq(branchMemberships.userId, tech.user.id));
    assert.deepEqual(memberships.map((m) => m.branchId), [north!.id]);

    const techBranches = await app.inject({ method: "GET", url: "/api/branches/me", headers: bearer(tech.accessToken) });
    assert.deepEqual(techBranches.json().branches.map((b: { name: string }) => b.name), ["Bonaberi"]);
    const otherBranch = await app.inject({ method: "GET", url: `/api/jobs?branch=${mainBranch}`, headers: bearer(tech.accessToken) });
    assert.equal(otherBranch.statusCode, 403);

    const twice = await app.inject({ method: "POST", url: "/api/invitations/accept", payload: { token, password: "Field-work-2026!" } });
    assert.equal(twice.statusCode, 409);
  });

  test("invitations expire, can be revoked and resent, and stay inside their organization", async () => {
    const created = await app.inject({ method: "POST", url: "/api/invitations", headers: bearer(ownerToken), payload: { role: "secretary", email: `sec-${unique}@example.com`, locale: "en" } });
    assert.equal(created.statusCode, 201, created.body);
    const { invitation, acceptUrl } = created.json();
    const firstToken = new URL(acceptUrl).hash.replace("#token=", "");

    const otherOrg = randomUUID();
    const otherOwner = randomUUID();
    await db.insert(orgs).values({ id: otherOrg, name: "Other onboarding org" });
    createdOrgs.push(otherOrg);
    await db.insert(users).values({ id: otherOwner, orgId: otherOrg, email: `other-${unique}@t.test`, name: "Other", role: "owner" });
    const otherToken = app.jwt.sign({ aud: "staff", userId: otherOwner, orgId: otherOrg, role: "owner" });
    const crossRevoke = await app.inject({ method: "POST", url: `/api/invitations/${invitation.id}/revoke`, headers: bearer(otherToken) });
    assert.equal(crossRevoke.statusCode, 404);
    const crossList = await app.inject({ method: "GET", url: "/api/invitations", headers: bearer(otherToken) });
    assert.equal(crossList.json().invitations.length, 0);

    const resent = await app.inject({ method: "POST", url: `/api/invitations/${invitation.id}/resend`, headers: bearer(ownerToken), payload: { locale: "en" } });
    assert.equal(resent.statusCode, 200);
    assert.equal(resent.json().invitation.sendCount, 2);
    const secondToken = new URL(resent.json().acceptUrl).hash.replace("#token=", "");
    assert.equal((await app.inject({ method: "POST", url: "/api/invitations/preview", payload: { token: firstToken } })).statusCode, 404);
    assert.equal((await app.inject({ method: "POST", url: "/api/invitations/preview", payload: { token: secondToken } })).statusCode, 200);

    await db.update(staffInvitations).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(staffInvitations.id, invitation.id));
    const expired = await app.inject({ method: "POST", url: "/api/invitations/accept", payload: { token: secondToken, password: "Office-work-2026!" } });
    assert.equal(expired.statusCode, 410);
    const list = await app.inject({ method: "GET", url: "/api/invitations", headers: bearer(ownerToken) });
    assert.equal(list.json().invitations.find((i: { id: string }) => i.id === invitation.id).state, "expired");

    await db.update(staffInvitations).set({ expiresAt: new Date(Date.now() + 86_400_000) }).where(eq(staffInvitations.id, invitation.id));
    const revoked = await app.inject({ method: "POST", url: `/api/invitations/${invitation.id}/revoke`, headers: bearer(ownerToken) });
    assert.equal(revoked.statusCode, 200);
    const afterRevoke = await app.inject({ method: "POST", url: "/api/invitations/accept", payload: { token: secondToken, password: "Office-work-2026!" } });
    assert.equal(afterRevoke.statusCode, 410);
    assert.equal(afterRevoke.json().code, "INVITATION_REVOKED");
  });
});
