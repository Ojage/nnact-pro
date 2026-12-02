// ONB-05: spreadsheet import of customers and equipment. A preview validates
// every row, flags duplicates (inside the file and against existing records)
// and returns a summary; a commit writes only valid, non-duplicate rows in
// one transaction. Everything stays inside the caller's organization, so a
// sandbox import never reaches production.
import { and, eq, sql } from "drizzle-orm";
import { customers, db, equipment } from "@nnact/db";
import { IMPORT_FIELDS, cellOf, isPlausiblePhone, normalizePhone, parseCsv, suggestMapping } from "@nnact/shared";
import type { ImportDuplicate, ImportMapping, ImportRowIssue, ImportSummaryDTO } from "@nnact/shared";
import { recordAudit } from "../../../platform/audit/audit-log.js";
import { markStep } from "./setup-progress.js";
import type { ImportActor, ImportRequest, PreparedCustomer, PreparedEquipment } from "./spreadsheet-import.types.js";
export type { ImportActor, ImportRequest } from "./spreadsheet-import.types.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanMapping(mapping: ImportMapping, fields: readonly string[], width: number): ImportMapping {
  const out: ImportMapping = {};
  for (const field of fields) {
    const index = mapping[field];
    out[field] = typeof index === "number" && Number.isInteger(index) && index >= 0 && index < width ? index : null;
  }
  return out;
}

async function prepareCustomers(orgId: string, rows: string[][], mapping: ImportMapping) {
  const invalid: ImportRowIssue[] = [];
  const duplicates: ImportDuplicate[] = [];
  const ready: PreparedCustomer[] = [];
  const seenPhones = new Map<string, number>();
  const seenEmails = new Map<string, number>();
  const existing = await db
    .select({ id: customers.id, phone: customers.phoneE164, email: customers.email })
    .from(customers)
    .where(eq(customers.orgId, orgId));
  const byPhone = new Map(existing.filter((row) => row.phone).map((row) => [row.phone!, row.id]));
  const byEmail = new Map(existing.filter((row) => row.email).map((row) => [row.email!.toLowerCase(), row.id]));

  rows.forEach((cells, index) => {
    const row = index + 2;
    const errors: string[] = [];
    const name = cellOf(cells, mapping, "name");
    const rawPhone = cellOf(cells, mapping, "phone");
    const rawEmail = cellOf(cells, mapping, "email").toLowerCase();
    if (!name) errors.push("name is required");
    const phone = rawPhone ? normalizePhone(rawPhone) : null;
    if (phone && !isPlausiblePhone(phone)) errors.push("phone number is not valid");
    if (rawEmail && !EMAIL.test(rawEmail)) errors.push("email is not valid");
    if (errors.length) {
      invalid.push({ row, errors });
      return;
    }
    const email = rawEmail || null;
    if (phone && byPhone.has(phone)) return void duplicates.push({ row, reason: "existing", field: "phone", existingId: byPhone.get(phone) });
    if (email && byEmail.has(email)) return void duplicates.push({ row, reason: "existing", field: "email", existingId: byEmail.get(email) });
    if (phone && seenPhones.has(phone)) return void duplicates.push({ row, reason: "in_file", field: "phone" });
    if (email && seenEmails.has(email)) return void duplicates.push({ row, reason: "in_file", field: "email" });
    if (phone) seenPhones.set(phone, row);
    if (email) seenEmails.set(email, row);
    ready.push({
      row,
      name,
      phone,
      email,
      company: cellOf(cells, mapping, "company") || null,
      address: cellOf(cells, mapping, "address") || null,
      notes: cellOf(cells, mapping, "notes") || null,
    });
  });
  return { invalid, duplicates, ready };
}

async function prepareEquipment(orgId: string, rows: string[][], mapping: ImportMapping) {
  const invalid: ImportRowIssue[] = [];
  const duplicates: ImportDuplicate[] = [];
  const ready: PreparedEquipment[] = [];
  const known = await db.select({ id: customers.id, name: customers.name, phone: customers.phoneE164 }).from(customers).where(eq(customers.orgId, orgId));
  const byPhone = new Map(known.filter((row) => row.phone).map((row) => [row.phone!, row.id]));
  const byName = new Map<string, string | null>();
  for (const row of known) {
    const key = row.name.trim().toLowerCase();
    byName.set(key, byName.has(key) ? null : row.id); // null marks an ambiguous name
  }
  const serials = new Set(
    (await db.select({ serial: equipment.serialNumber }).from(equipment).where(and(eq(equipment.orgId, orgId), sql`${equipment.serialNumber} IS NOT NULL`)))
      .map((row) => row.serial!.toLowerCase()),
  );
  const seenSerials = new Set<string>();

  rows.forEach((cells, index) => {
    const row = index + 2;
    const errors: string[] = [];
    const type = cellOf(cells, mapping, "type");
    if (!type) errors.push("equipment type is required");
    const phone = cellOf(cells, mapping, "customerPhone");
    const name = cellOf(cells, mapping, "customer").toLowerCase();
    let customerId: string | null | undefined = phone ? byPhone.get(normalizePhone(phone)) : undefined;
    if (!customerId && name) customerId = byName.get(name);
    if (customerId === null) errors.push("several customers have this name; add the customer's phone");
    else if (!customerId) errors.push("customer not found; import customers first");
    if (errors.length || !customerId) {
      invalid.push({ row, errors });
      return;
    }
    const serial = cellOf(cells, mapping, "serialNumber") || null;
    const key = serial?.toLowerCase();
    if (key && serials.has(key)) return void duplicates.push({ row, reason: "existing", field: "serialNumber" });
    if (key && seenSerials.has(key)) return void duplicates.push({ row, reason: "in_file", field: "serialNumber" });
    if (key) seenSerials.add(key);
    ready.push({
      row,
      customerId,
      type,
      make: cellOf(cells, mapping, "make") || null,
      model: cellOf(cells, mapping, "model") || null,
      serialNumber: serial,
      capacity: cellOf(cells, mapping, "capacity") || null,
      notes: cellOf(cells, mapping, "notes") || null,
    });
  });
  return { invalid, duplicates, ready };
}

export async function importSpreadsheet(actor: ImportActor, request: ImportRequest): Promise<ImportSummaryDTO> {
  const [headers = [], ...rows] = parseCsv(request.csv);
  const fields = IMPORT_FIELDS[request.kind];
  const mapping = cleanMapping(request.mapping ?? suggestMapping(headers, request.kind), fields, headers.length);
  const prepared = request.kind === "customers"
    ? await prepareCustomers(actor.orgId, rows, mapping)
    : await prepareEquipment(actor.orgId, rows, mapping);
  let created = 0;
  if (request.commit && prepared.ready.length) {
    await db.transaction(async (tx) => {
      if (request.kind === "customers") {
        for (const item of prepared.ready as PreparedCustomer[]) {
          await tx.insert(customers).values({ orgId: actor.orgId, name: item.name, phone: item.phone, phoneE164: item.phone, email: item.email, company: item.company, address: item.address, notes: item.notes });
        }
      } else {
        for (const item of prepared.ready as PreparedEquipment[]) {
          await tx.insert(equipment).values({ orgId: actor.orgId, customerId: item.customerId, type: item.type, make: item.make, model: item.model, serialNumber: item.serialNumber, capacity: item.capacity, notes: item.notes });
        }
      }
      created = prepared.ready.length;
      await recordAudit(
        { orgId: actor.orgId, actorUserId: actor.userId, action: "import.completed", targetType: request.kind, details: { created, invalid: prepared.invalid.length, duplicates: prepared.duplicates.length } },
        tx,
      );
    });
    await markStep(actor.orgId, actor.userId, "import", "done");
  }
  return {
    kind: request.kind,
    headers,
    mapping,
    totalRows: rows.length,
    validRows: prepared.ready.length,
    invalid: prepared.invalid,
    duplicates: prepared.duplicates,
    created,
    committed: request.commit,
  };
}
