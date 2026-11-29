import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith(".") && specifier.endsWith(".js")) return next(`${specifier.slice(0, -3)}.ts`, context);
      throw error;
    }
  },
});
const { SqlSyncStore, migrateSqlSyncStore, SQL_SYNC_SCHEMA_VERSION } = await import("../src/sql-sync-store.ts");
const { SyncEngine } = await import("../src/sync-engine.ts");

/** expo-sqlite's async API over node:sqlite, file-backed so "restarts" reopen it. */
function open(path) {
  const db = new DatabaseSync(path);
  return {
    raw: db,
    async execAsync(source) { db.exec(source); },
    async runAsync(source, params) { return db.prepare(source).run(...params); },
    async getAllAsync(source, params) { return db.prepare(source).all(...params); },
    async withTransactionAsync(task) {
      db.exec("BEGIN");
      try { await task(); db.exec("COMMIT"); } catch (error) { db.exec("ROLLBACK"); throw error; }
    },
  };
}

const file = () => `${process.env.TMPDIR ?? "/tmp"}/nnact-sync-${process.pid}-${Math.random().toString(36).slice(2)}.db`;
const op = { opId: "op-1", type: "update", table: "jobs", entityId: "0b7f1c62-5c1e-4f55-9d6a-2b1f6a0e8c11", baseVersion: 1, payload: { status: "completed" } };

test("the schema migrates once and records its version", async () => {
  const db = open(":memory:");
  assert.equal(await migrateSqlSyncStore(db), SQL_SYNC_SCHEMA_VERSION);
  assert.equal(await migrateSqlSyncStore(db), SQL_SYNC_SCHEMA_VERSION);
  assert.equal(db.raw.prepare("PRAGMA user_version").get().user_version, SQL_SYNC_SCHEMA_VERSION);
});

test("queued work and pulled rows survive an app restart", async () => {
  const path = file();
  let db = open(path);
  await migrateSqlSyncStore(db);
  let store = new SqlSyncStore(db);
  await store.enqueue(op, 10);
  await store.enqueue(op, 11);
  await store.applyPage("tech:u", { protocolVersion: 2, bucket: "tech:u", environment: "production", mode: "snapshot", changes: [{ table: "jobs", entityId: "j1", op: "upsert", version: 3, row: { id: "j1", version: 3, title: "Fridge" } }], cursor: "s.9.2.-", hasMore: true });
  db.raw.close();

  db = open(path);
  await migrateSqlSyncStore(db);
  store = new SqlSyncStore(db);
  assert.equal((await store.due(100, 10)).length, 1);
  assert.equal(await store.cursor("tech:u"), "s.9.2.-");
  assert.deepEqual(await store.rows("jobs"), [{ id: "j1", version: 3, title: "Fridge" }]);
});

test("an older version never overwrites a newer local row", async () => {
  const db = open(":memory:");
  await migrateSqlSyncStore(db);
  const store = new SqlSyncStore(db);
  const page = (version, title) => ({ protocolVersion: 2, bucket: "b", environment: "production", mode: "changes", changes: [{ table: "jobs", entityId: "j1", op: "upsert", version, row: { id: "j1", version, title } }], cursor: `c.1.${version}`, hasMore: false });
  await store.applyPage("b", page(5, "new"));
  await store.applyPage("b", page(4, "old"));
  assert.equal((await store.rows("jobs"))[0].title, "new");
});

test("a failed page leaves neither rows nor cursor behind", async () => {
  const db = open(":memory:");
  await migrateSqlSyncStore(db);
  const store = new SqlSyncStore(db);
  const bad = { protocolVersion: 2, bucket: "b", environment: "production", mode: "changes", changes: [{ table: "jobs", entityId: "j1", op: "upsert", version: 1, row: { id: "j1" } }, { table: null, entityId: "j2", op: "upsert", version: 1, row: { id: "j2" } }], cursor: "c.1.1", hasMore: false };
  await assert.rejects(store.applyPage("b", bad));
  assert.equal(await store.cursor("b"), null);
  assert.deepEqual(await store.rows("jobs"), []);
});

test("the engine drives the durable store end to end", async () => {
  const db = open(":memory:");
  await migrateSqlSyncStore(db);
  const store = new SqlSyncStore(db);
  const transport = {
    async push(ops) { return ops.map((o) => ({ opId: o.opId, ok: false, status: "conflict", conflict: { currentVersion: 4, conflictId: "c-9" } })); },
    async pull(bucket) { return { protocolVersion: 2, bucket, environment: "production", mode: "changes", changes: [], cursor: "c.2.2", hasMore: false }; },
  };
  const engine = new SyncEngine({ store, transport, context: { deviceId: "d", environment: "production" }, buckets: ["tech:u"] });
  await engine.enqueue(op);
  const run = await engine.sync();
  assert.equal(run.counts.conflict, 1);
  const [entry] = await store.attention();
  assert.equal(entry.conflictId, "c-9");
  await store.retry("op-1", Date.now());
  assert.equal((await store.counts()).pending, 1);
  await store.wipe();
  assert.equal((await store.counts()).pending, 0);
});
