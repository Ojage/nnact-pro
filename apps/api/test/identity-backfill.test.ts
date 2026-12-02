// Migration 0070 on a copy of the schema as it stood before it (0000-0069):
// existing users become identities plus memberships, ids stay stable, and
// edge cases (one person in two orgs, phone-only, inactive duplicates, a
// phone shared by two emails, sandbox shadows, agents) land correctly.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const dbDir = fileURLToPath(new URL("../../../packages/db/", import.meta.url));
const requireFromDb = createRequire(join(dbDir, "package.json"));
const postgres = (await import(pathToFileURL(requireFromDb.resolve("postgres")).href)).default as typeof import("postgres").default;
const { drizzle } = await import(pathToFileURL(requireFromDb.resolve("drizzle-orm/postgres-js")).href);
const { migrate } = await import(pathToFileURL(requireFromDb.resolve("drizzle-orm/postgres-js/migrator")).href);

const baseUrl = process.env.DATABASE_URL;
const name = `nnact_backfill_${randomBytes(4).toString("hex")}`;
const freshName = `nnact_fresh_${randomBytes(4).toString("hex")}`;
let available = false;
if (baseUrl) {
  try {
    const admin = postgres(baseUrl, { max: 1, onnotice: () => undefined });
    await admin.unsafe(`CREATE DATABASE ${name}`);
    await admin.unsafe(`CREATE DATABASE ${freshName}`);
    await admin.end();
    available = true;
  } catch {
    available = false;
  }
}
const url = baseUrl ? (() => { const u = new URL(baseUrl); u.pathname = `/${name}`; return u.toString(); })() : "";

async function migrationsUpTo(maxIdx: number): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "nnact-migrations-"));
  await cp(join(dbDir, "drizzle"), dir, { recursive: true });
  const journalPath = join(dir, "meta", "_journal.json");
  const journal = JSON.parse(await readFile(journalPath, "utf8")) as { entries: Array<{ idx: number }> };
  journal.entries = journal.entries.filter((entry) => entry.idx <= maxIdx);
  await writeFile(journalPath, JSON.stringify(journal));
  return dir;
}

describe("identity backfill (migration 0070)", { skip: available ? false : "needs a Postgres where the test user may create databases" }, () => {
  const sql = available ? postgres(url, { max: 1, onnotice: () => undefined }) : null;
  const dirs: string[] = [];

  after(async () => {
    await sql?.end();
    for (const dir of dirs) await rm(dir, { recursive: true, force: true });
    if (available && baseUrl) {
      const admin = postgres(baseUrl, { max: 1, onnotice: () => undefined });
      await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.unsafe(`DROP DATABASE IF EXISTS ${freshName} WITH (FORCE)`);
      await admin.end();
    }
  });

  test("users become identities and memberships without changing ids", async () => {
    const before = await migrationsUpTo(69);
    dirs.push(before);
    await migrate(drizzle(sql), { migrationsFolder: before });
    // 0037 (email unique among active users only) is not in the journal, so
    // some databases have it applied by hand and others do not. Use its
    // shape here: it allows the inactive duplicates the backfill must handle.
    await sql!.unsafe(`DROP INDEX IF EXISTS "users_email_global_idx"; CREATE UNIQUE INDEX "users_email_global_idx" ON "users" (lower("email")) WHERE "active"`);

    const [a] = await sql!`insert into orgs (name) values ('Org A') returning id`;
    const [b] = await sql!`insert into orgs (name) values ('Org B') returning id`;
    const [s] = await sql!`insert into orgs (name, environment, production_org_id) values ('Org A sandbox', 'sandbox', ${a!.id}) returning id`;
    const insert = async (org: string, values: Record<string, unknown>) => {
      const [row] = await sql!`insert into users ${sql!({ org_id: org, ...values })} returning id`;
      return String(row!.id);
    };
    const pA = await insert(a!.id, { email: "p@x.cm", name: "Pauline", role: "owner", password_hash: "hA", phone: "237690000001", created_at: "2026-01-01T00:00:00Z" });
    const pB = await insert(b!.id, { email: "P@X.cm", name: "Pauline", role: "dispatcher", password_hash: "hB", branch_access: "specific", active: false, created_at: "2026-02-01T00:00:00Z" });
    const phoneOnly = await insert(a!.id, { email: "p237690000002@phone-only.invalid", name: "Jean", role: "technician", password_hash: "hJ", phone: "237690000002" });
    const oldDup = await insert(a!.id, { email: "dup@x.cm", name: "Old", role: "technician", password_hash: "hOld", active: false, created_at: "2025-01-01T00:00:00Z" });
    const newDup = await insert(a!.id, { email: "dup@x.cm", name: "New", role: "technician", password_hash: "hNew", created_at: "2026-03-01T00:00:00Z" });
    const q1 = await insert(a!.id, { email: "q1@x.cm", name: "Q1", role: "secretary", password_hash: "hq1", phone: "237690000003", active: false, created_at: "2025-05-01T00:00:00Z" });
    const q2 = await insert(b!.id, { email: "q2@x.cm", name: "Q2", role: "secretary", password_hash: "hq2", phone: "237690000003", created_at: "2026-05-01T00:00:00Z" });
    const shadow = await insert(s!.id, { email: "shadow@sandbox.invalid", name: "Pauline", role: "owner", production_user_id: pA });
    const agent = await insert(a!.id, { email: "agent@x.cm", name: "Dispatch agent", role: "agent" });
    const [customer] = await sql!`insert into customers (org_id, name) values (${a!.id}, 'C') returning id`;
    const [job] = await sql!`insert into jobs (org_id, customer_id, title, assigned_to) values (${a!.id}, ${customer!.id}, 'J', ${pA}) returning id`;

    const full = await migrationsUpTo(10_000);
    dirs.push(full);
    await migrate(drizzle(sql), { migrationsFolder: full });

    const rows = await sql!`select id, identity_id from users`;
    const identityOf = new Map(rows.map((row) => [String(row.id), row.identity_id ? String(row.identity_id) : null]));
    const identities = await sql!`select id, email, phone, password_hash from identities`;
    const byId = new Map(identities.map((row) => [String(row.id), row]));

    assert.ok(identityOf.get(pA));
    // Before identities an email was unique among active users, so the same
    // person's second organization could only hold an inactive row.
    assert.equal(identityOf.get(pA), identityOf.get(pB), "one person in two organizations is one identity");
    assert.equal(byId.get(identityOf.get(pA)!)!.email, "p@x.cm");
    assert.equal(byId.get(identityOf.get(pA)!)!.password_hash, "hA", "credentials come from the active row");
    const indexes = await sql!`select indexname from pg_indexes where tablename = 'users' and indexname in ('users_email_global_idx', 'users_org_email_active_idx')`;
    assert.deepEqual(indexes.map((row) => row.indexname), ["users_org_email_active_idx"], "an email may be active in several organizations");

    const jean = byId.get(identityOf.get(phoneOnly)!)!;
    assert.equal(jean.email, null, "placeholder emails do not become identity emails");
    assert.equal(jean.phone, "237690000002");

    assert.equal(identityOf.get(oldDup), null, "an older duplicate in the same organization stays unlinked");
    assert.equal(byId.get(identityOf.get(newDup)!)!.password_hash, "hNew");

    assert.notEqual(identityOf.get(q1), identityOf.get(q2));
    assert.equal(byId.get(identityOf.get(q2)!)!.phone, "237690000003");
    assert.equal(byId.get(identityOf.get(q1)!)!.phone, null, "a shared phone stays with the active person");

    assert.equal(identityOf.get(shadow), identityOf.get(pA), "a sandbox shadow belongs to its person");
    assert.equal(identityOf.get(agent), null);

    const [stillAssigned] = await sql!`select assigned_to from jobs where id = ${job!.id}`;
    assert.equal(stillAssigned!.assigned_to, pA, "foreign keys to users are untouched");
    const temp = await sql!`select count(*)::int as n from pg_tables where tablename in ('identity_backfill', 'identity_keys')`;
    assert.equal(temp[0]!.n, 0);
  });

  test("a fresh install applies every migration in one run", async () => {
    // The migrator runs pending migrations in one transaction, so a migration
    // must not use an enum value added earlier in the same run.
    const freshUrl = new URL(baseUrl!);
    freshUrl.pathname = `/${freshName}`;
    const fresh = postgres(freshUrl.toString(), { max: 1, onnotice: () => undefined });
    try {
      const all = await migrationsUpTo(10_000);
      dirs.push(all);
      await migrate(drizzle(fresh), { migrationsFolder: all });
      const [row] = await fresh`select count(*)::int as n from information_schema.tables where table_name = 'identities'`;
      assert.equal(row!.n, 1);
    } finally {
      await fresh.end();
    }
  });
});
