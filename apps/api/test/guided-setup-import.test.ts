// ONB-04 guided setup and ONB-05 spreadsheet import against a real Postgres.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";

process.env.NODE_ENV = "test";

const { buildServer } = await import("../src/server.js");
const { db, closeDb, orgs, users, customers, equipment, organizationOnboarding } = await import("@nnact/db");
const { eq, sql } = await import("drizzle-orm");

let reachable = false;
try {
  await Promise.race([db.execute(sql`select 1 from organization_onboarding limit 1`), new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3_000))]);
  reachable = true;
} catch {
  reachable = false;
}

const ORG = randomUUID();
const OTHER = randomUUID();
const ids = { owner: randomUUID(), tech: randomUUID(), other: randomUUID() };
const app = buildServer();
const session = (userId: string, role: string, orgId = ORG) => ({ authorization: `Bearer ${app.jwt.sign({ aud: "staff", userId, orgId, role })}` });

describe("guided setup and spreadsheet import", { skip: reachable ? false : "no migrated Postgres in DATABASE_URL" }, () => {
  before(async () => {
    await app.ready();
    await db.insert(orgs).values([{ id: ORG, name: "Setup org" }, { id: OTHER, name: "Other setup org" }]);
    await db.insert(users).values([
      { id: ids.owner, orgId: ORG, email: `o-${ORG}@t.test`, name: "Owner", role: "owner" },
      { id: ids.tech, orgId: ORG, email: `t-${ORG}@t.test`, name: "Tech", role: "technician" },
      { id: ids.other, orgId: OTHER, email: `x-${ORG}@t.test`, name: "Other", role: "owner" },
    ]);
    await db.insert(customers).values([{ orgId: ORG, name: "Existing Client", phone: "237699111111", phoneE164: "237699111111" }, { orgId: OTHER, name: "Other org client", phone: "237699222222", phoneE164: "237699222222" }]);
  });

  after(async () => {
    await app.close();
    await db.delete(orgs).where(eq(orgs.id, ORG));
    await db.delete(orgs).where(eq(orgs.id, OTHER));
    await closeDb();
  });

  test("owners save setup step by step into the business settings", async () => {
    const hours = await app.inject({ method: "PUT", url: "/api/onboarding/setup/working_hours", headers: session(ids.owner, "owner"), payload: { timezone: "Africa/Douala", workDays: ["mon", "tue", "wed", "thu", "fri", "sat"], startTime: "07:30", endTime: "18:00" } });
    assert.equal(hours.statusCode, 200, hours.body);
    assert.equal(hours.json().settings.businessHours.startTime, "07:30");
    const rates = await app.inject({ method: "PUT", url: "/api/onboarding/setup/labour_rates", headers: session(ids.owner, "owner"), payload: { hourlyRate: 5000, calloutFee: 10000 } });
    assert.deepEqual(rates.json().labourRates, { hourlyRate: 5000, calloutFee: 10000 });
    const pay = await app.inject({ method: "PUT", url: "/api/onboarding/setup/payment_methods", headers: session(ids.owner, "owner"), payload: { cash: true, mobileMoney: true, card: false, bankTransfer: false } });
    assert.equal(pay.json().paymentMethods.mobileMoney, true);
    const docs = await app.inject({ method: "PUT", url: "/api/onboarding/setup/documents", headers: session(ids.owner, "owner"), payload: { invoiceDueDays: 15, estimateExpirationDays: 30 } });
    assert.equal(docs.json().settings.invoice.netDays, 15);
    const bad = await app.inject({ method: "PUT", url: "/api/onboarding/setup/working_hours", headers: session(ids.owner, "owner"), payload: { workDays: ["mon"], startTime: "18:00", endTime: "08:00" } });
    assert.equal(bad.statusCode, 400);
    const tech = await app.inject({ method: "PUT", url: "/api/onboarding/setup/service_areas", headers: session(ids.tech, "technician"), payload: { areas: ["Akwa"] } });
    assert.equal(tech.statusCode, 403);
    const [progress] = await db.select().from(organizationOnboarding).where(eq(organizationOnboarding.orgId, ORG));
    assert.equal(progress!.steps.working_hours?.status, "done");
    assert.equal(progress!.steps.labour_rates?.status, "done");
  });

  test("a customer import previews, flags problems and duplicates, then commits once", async () => {
    const csv = "Nom;Téléphone;Courriel;Adresse\nAwa Ngono;699 33 33 33;awa@example.com;Akwa\n;699444444;;\nDuplicate Existing;699111111;;\nAwa again;699333333;;\nBad mail;699555555;not-an-email;\nPaul;677666666;;Bonaberi\n";
    const preview = await app.inject({ method: "POST", url: "/api/onboarding/imports", headers: session(ids.owner, "owner"), payload: { kind: "customers", csv } });
    assert.equal(preview.statusCode, 200, preview.body);
    const body = preview.json();
    assert.equal(body.totalRows, 6);
    assert.equal(body.validRows, 2);
    assert.deepEqual(body.invalid.map((r: { row: number }) => r.row), [3, 6]);
    assert.deepEqual(body.duplicates.map((d: { row: number; reason: string }) => `${d.row}:${d.reason}`), ["4:existing", "5:in_file"]);
    assert.equal(body.created, 0);
    assert.equal((await db.select().from(customers).where(eq(customers.orgId, ORG))).length, 1, "a preview writes nothing");

    const commit = await app.inject({ method: "POST", url: "/api/onboarding/imports", headers: session(ids.owner, "owner"), payload: { kind: "customers", csv, commit: true } });
    assert.equal(commit.json().created, 2);
    const again = await app.inject({ method: "POST", url: "/api/onboarding/imports", headers: session(ids.owner, "owner"), payload: { kind: "customers", csv, commit: true } });
    assert.equal(again.json().created, 0, "re-importing the same file creates no duplicates");
    assert.equal((await db.select().from(customers).where(eq(customers.orgId, OTHER))).length, 1, "another organization is untouched");
    const tech = await app.inject({ method: "POST", url: "/api/onboarding/imports", headers: session(ids.tech, "technician"), payload: { kind: "customers", csv } });
    assert.equal(tech.statusCode, 403);
  });

  test("equipment links to this organization's customers only", async () => {
    const csv = "Client,Customer phone,Type,Marque,Modèle,Numéro de série\nAwa Ngono,,Split AC,LG,S12,SN-1\n,699222222,Fridge,Haier,H1,SN-2\nPaul,,Freezer,,,SN-1\n";
    const res = await app.inject({ method: "POST", url: "/api/onboarding/imports", headers: session(ids.owner, "owner"), payload: { kind: "equipment", csv, commit: true } });
    const body = res.json();
    assert.equal(body.created, 1);
    assert.deepEqual(body.invalid.map((r: { row: number }) => r.row), [3], "a phone from another organization is not found");
    assert.equal(body.duplicates[0].field, "serialNumber");
    const rows = await db.select().from(equipment).where(eq(equipment.orgId, ORG));
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.make, "LG");
  });
});
