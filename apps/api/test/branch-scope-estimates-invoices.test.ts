import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";

process.env.NODE_ENV = "test";

const { buildServer } = await import("../src/server.js");
const {
  db,
  closeDb,
  orgs,
  users,
  customers,
  branches,
  jobs,
  estimates,
  estimateOptions,
  estimateOptionLineItems,
  invoices,
  invoiceLineItems,
  payments,
} = await import("@nnact/db");
const { eq, sql } = await import("drizzle-orm");

let reachable = false;
try {
  await Promise.race([
    db.execute(sql`select 1 from estimates limit 1`),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3_000)),
  ]);
  reachable = true;
} catch {
  reachable = false;
}

const ORG = randomUUID();
const ids = { owner: randomUUID(), customer: randomUUID() };
const publicIds = {
  a: `a${ORG.replace(/-/g, "").slice(0, 8)}`,
  b: `b${ORG.replace(/-/g, "").slice(0, 8)}`,
};
const idsOf = { a: "", b: "", job: "" };
const records = {
  estimate: "",
  sendEstimate: "",
  option: "",
  statusInvoice: "",
  lineInvoice: "",
  payInvoice: "",
  checkoutInvoice: "",
};
const app = buildServer();
const session = (userId: string, role: string) => ({
  authorization: `Bearer ${app.jwt.sign({ aud: "staff", userId, orgId: ORG, role })}`,
});

describe("branch-scoped estimate and invoice operations", { skip: reachable ? false : "no migrated Postgres in DATABASE_URL" }, () => {
  before(async () => {
    await app.ready();
    await db.insert(orgs).values({ id: ORG, name: "Estimate invoice scope org", shortName: "EISCOPE" });
    await db.insert(users).values({
      id: ids.owner,
      orgId: ORG,
      email: `o-${ORG}@t.test`,
      name: "Owner",
      role: "owner",
    });
    const [branchA] = await db
      .insert(branches)
      .values({ orgId: ORG, publicId: publicIds.a, name: "Branch A", isDefault: false })
      .returning();
    const [branchB] = await db
      .insert(branches)
      .values({ orgId: ORG, publicId: publicIds.b, name: "Branch B", isDefault: false })
      .returning();
    idsOf.a = branchA!.id;
    idsOf.b = branchB!.id;
    await db.insert(customers).values({ id: ids.customer, orgId: ORG, name: "Scope customer" });
    const [job] = await db
      .insert(jobs)
      .values({ orgId: ORG, branchId: idsOf.b, customerId: ids.customer, title: "Branch B job", total: 10_000 })
      .returning();
    idsOf.job = job!.id;

    const [estimate] = await db
      .insert(estimates)
      .values({ orgId: ORG, jobId: idsOf.job, number: "EST-B-1", status: "draft" })
      .returning();
    const [sendEstimate] = await db
      .insert(estimates)
      .values({ orgId: ORG, jobId: idsOf.job, number: "EST-B-2", status: "draft" })
      .returning();
    const [option] = await db
      .insert(estimateOptions)
      .values({ orgId: ORG, estimateId: estimate!.id, label: "Base", position: 0, total: 10_000 })
      .returning();
    records.estimate = estimate!.id;
    records.sendEstimate = sendEstimate!.id;
    records.option = option!.id;

    const insertedInvoices = await db
      .insert(invoices)
      .values([
        { orgId: ORG, jobId: idsOf.job, number: "INV-B-1", status: "draft", total: 10_000 },
        { orgId: ORG, jobId: idsOf.job, number: "INV-B-2", status: "draft", total: 10_000 },
        { orgId: ORG, jobId: idsOf.job, number: "INV-B-3", status: "sent", total: 10_000 },
        { orgId: ORG, jobId: idsOf.job, number: "INV-B-4", status: "sent", total: 10_000 },
      ])
      .returning();
    records.statusInvoice = insertedInvoices[0]!.id;
    records.lineInvoice = insertedInvoices[1]!.id;
    records.payInvoice = insertedInvoices[2]!.id;
    records.checkoutInvoice = insertedInvoices[3]!.id;
  });

  after(async () => {
    await app.close();
    await db.delete(orgs).where(eq(orgs.id, ORG));
    await closeDb();
  });

  test("estimate send is blocked outside the estimate's branch", async () => {
    const crossBranch = await app.inject({
      method: "POST",
      url: `/api/estimates/${records.sendEstimate}/send?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
    });
    assert.equal(crossBranch.statusCode, 404);
    const [unchanged] = await db.select({ status: estimates.status }).from(estimates).where(eq(estimates.id, records.sendEstimate));
    assert.equal(unchanged?.status, "draft");

    const inBranch = await app.inject({
      method: "POST",
      url: `/api/estimates/${records.sendEstimate}/send?branch=${publicIds.b}`,
      headers: session(ids.owner, "owner"),
    });
    assert.equal(inBranch.statusCode, 200);
    assert.equal(inBranch.json().status, "sent");
  });

  test("estimate option and line writes are blocked outside the estimate's branch", async () => {
    const before = await db.select().from(estimateOptions).where(eq(estimateOptions.estimateId, records.estimate));
    const crossCreate = await app.inject({
      method: "POST",
      url: `/api/estimates/${records.estimate}/options?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
      payload: { label: "Wrong branch option" },
    });
    assert.equal(crossCreate.statusCode, 404);
    const afterCrossCreate = await db.select().from(estimateOptions).where(eq(estimateOptions.estimateId, records.estimate));
    assert.equal(afterCrossCreate.length, before.length);

    const created = await app.inject({
      method: "POST",
      url: `/api/estimates/${records.estimate}/options?branch=${publicIds.b}`,
      headers: session(ids.owner, "owner"),
      payload: { label: "Alternate" },
    });
    assert.equal(created.statusCode, 201);

    const crossPatch = await app.inject({
      method: "PATCH",
      url: `/api/estimates/${records.estimate}/options/${records.option}?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
      payload: { label: "Wrong branch label" },
    });
    assert.equal(crossPatch.statusCode, 409);
    const [unchangedOption] = await db.select({ label: estimateOptions.label }).from(estimateOptions).where(eq(estimateOptions.id, records.option));
    assert.equal(unchangedOption?.label, "Base");

    const patched = await app.inject({
      method: "PATCH",
      url: `/api/estimates/${records.estimate}/options/${records.option}?branch=${publicIds.b}`,
      headers: session(ids.owner, "owner"),
      payload: { label: "Updated base" },
    });
    assert.equal(patched.statusCode, 200);
    assert.equal(patched.json().label, "Updated base");

    const crossLine = await app.inject({
      method: "POST",
      url: `/api/estimates/${records.estimate}/options/${records.option}/lines?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
      payload: { description: "Wrong branch line", quantity: 1, unitPrice: 1_000 },
    });
    assert.equal(crossLine.statusCode, 409);
    const linesBefore = await db.select().from(estimateOptionLineItems).where(eq(estimateOptionLineItems.optionId, records.option));
    assert.equal(linesBefore.length, 0);

    const line = await app.inject({
      method: "POST",
      url: `/api/estimates/${records.estimate}/options/${records.option}/lines?branch=${publicIds.b}`,
      headers: session(ids.owner, "owner"),
      payload: { description: "Branch B line", quantity: 1, unitPrice: 1_000 },
    });
    assert.equal(line.statusCode, 201);
    const lineId = line.json().lineItem.id;

    const crossDelete = await app.inject({
      method: "DELETE",
      url: `/api/estimates/${records.estimate}/options/${records.option}/lines/${lineId}?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
    });
    assert.equal(crossDelete.statusCode, 409);
    const [unchangedLine] = await db.select().from(estimateOptionLineItems).where(eq(estimateOptionLineItems.id, lineId));
    assert.ok(unchangedLine);

    const deleted = await app.inject({
      method: "DELETE",
      url: `/api/estimates/${records.estimate}/options/${records.option}/lines/${lineId}?branch=${publicIds.b}`,
      headers: session(ids.owner, "owner"),
    });
    assert.equal(deleted.statusCode, 200);
  });

  test("invoice status changes are blocked outside the invoice's branch", async () => {
    const crossBranch = await app.inject({
      method: "PATCH",
      url: `/api/invoices/${records.statusInvoice}?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
      payload: { status: "sent" },
    });
    assert.equal(crossBranch.statusCode, 404);
    const [unchanged] = await db.select({ status: invoices.status }).from(invoices).where(eq(invoices.id, records.statusInvoice));
    assert.equal(unchanged?.status, "draft");

    const inBranch = await app.inject({
      method: "PATCH",
      url: `/api/invoices/${records.statusInvoice}?branch=${publicIds.b}`,
      headers: session(ids.owner, "owner"),
      payload: { status: "sent" },
    });
    assert.equal(inBranch.statusCode, 200);
    assert.deepEqual(inBranch.json(), { ok: true, status: "sent" });
  });

  test("invoice line writes are blocked outside the invoice's branch", async () => {
    const crossCreate = await app.inject({
      method: "POST",
      url: `/api/invoices/${records.lineInvoice}/lines?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
      payload: { description: "Wrong branch line", quantity: 1, unitPrice: 1_000 },
    });
    assert.equal(crossCreate.statusCode, 409);
    const linesBefore = await db.select().from(invoiceLineItems).where(eq(invoiceLineItems.invoiceId, records.lineInvoice));
    assert.equal(linesBefore.length, 0);

    const created = await app.inject({
      method: "POST",
      url: `/api/invoices/${records.lineInvoice}/lines?branch=${publicIds.b}`,
      headers: session(ids.owner, "owner"),
      payload: { description: "Branch B line", quantity: 1, unitPrice: 1_000 },
    });
    assert.equal(created.statusCode, 201);
    const lineId = created.json().lineItem.id;

    const crossPatch = await app.inject({
      method: "PATCH",
      url: `/api/invoices/${records.lineInvoice}/lines/${lineId}?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
      payload: { description: "Wrong branch description" },
    });
    assert.equal(crossPatch.statusCode, 409);
    const crossDelete = await app.inject({
      method: "DELETE",
      url: `/api/invoices/${records.lineInvoice}/lines/${lineId}?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
    });
    assert.equal(crossDelete.statusCode, 409);
    const [unchangedLine] = await db.select().from(invoiceLineItems).where(eq(invoiceLineItems.id, lineId));
    assert.equal(unchangedLine?.description, "Branch B line");

    const deleted = await app.inject({
      method: "DELETE",
      url: `/api/invoices/${records.lineInvoice}/lines/${lineId}?branch=${publicIds.b}`,
      headers: session(ids.owner, "owner"),
    });
    assert.equal(deleted.statusCode, 200);
  });

  test("invoice payments are blocked outside the invoice's branch", async () => {
    const crossBranch = await app.inject({
      method: "POST",
      url: `/api/invoices/${records.payInvoice}/pay?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
      payload: { amount: 2_500, method: "manual" },
    });
    assert.equal(crossBranch.statusCode, 404);
    const paymentsBefore = await db.select().from(payments).where(eq(payments.invoiceId, records.payInvoice));
    assert.equal(paymentsBefore.length, 0);

    const inBranch = await app.inject({
      method: "POST",
      url: `/api/invoices/${records.payInvoice}/pay?branch=${publicIds.b}`,
      headers: session(ids.owner, "owner"),
      payload: { amount: 2_500, method: "manual" },
    });
    assert.equal(inBranch.statusCode, 200);
    assert.equal(inBranch.json().status, "sent");
    const paymentsAfter = await db.select().from(payments).where(eq(payments.invoiceId, records.payInvoice));
    assert.equal(paymentsAfter.length, 1);
  });

  test("checkout resolves the invoice branch before checking Stripe configuration", async () => {
    const crossBranch = await app.inject({
      method: "POST",
      url: `/api/invoices/${records.checkoutInvoice}/checkout?branch=${publicIds.a}`,
      headers: session(ids.owner, "owner"),
    });
    assert.equal(crossBranch.statusCode, 404);
  });
});
