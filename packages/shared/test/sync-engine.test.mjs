import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

// src files import siblings as "./x.js" (the TypeScript convention); plain
// node type stripping needs the .ts file, so map the extension for this test.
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
const { SyncEngine } = await import("../src/sync-engine.ts");
const { MemorySyncStore } = await import("../src/memory-sync-store.ts");

const context = { deviceId: "phone-1", environment: "production" };
const op = (n) => ({ opId: `op-${n}`, type: "update", table: "jobs", entityId: "0b7f1c62-5c1e-4f55-9d6a-2b1f6a0e8c1" + n, baseVersion: 1, payload: { status: "completed" } });

function server({ results = (ops) => ops.map((o) => ({ opId: o.opId, ok: true, status: "accepted", version: 2 })), pages = [] } = {}) {
  const calls = { push: [], pull: [] };
  let offline = false;
  return {
    calls,
    setOffline(value) { offline = value; },
    async push(ops) {
      calls.push.push(ops.map((o) => o.opId));
      if (offline) throw { status: 0, message: "offline" };
      return results(ops);
    },
    async pull(bucket, after) {
      calls.pull.push(after);
      if (offline) throw { status: 0, message: "offline" };
      const next = pages.shift();
      if (next instanceof Error || (next && next.status)) throw next;
      return next ?? { protocolVersion: 2, bucket, environment: "production", mode: "changes", changes: [], cursor: after ?? "c.0.0", hasMore: false };
    },
  };
}

test("work queued offline survives and syncs on reconnect", async () => {
  let clock = 1_000;
  const store = new MemorySyncStore();
  const transport = server();
  const engine = new SyncEngine({ store, transport, context, buckets: [], now: () => clock, random: () => 0.5 });
  await engine.enqueue(op(1));
  await engine.enqueue(op(1));
  transport.setOffline(true);
  const offline = await engine.sync();
  assert.equal(offline.state, "offline");
  assert.equal(offline.counts.pending, 1);
  assert.equal(store.outbox.get("op-1").attempts, 1);

  transport.setOffline(false);
  const early = await engine.sync();
  assert.equal(early.pushed, 0, "backoff is respected");
  clock += 60_000;
  const done = await engine.sync();
  assert.equal(done.pushed, 1);
  assert.equal(done.state, "idle");
  assert.equal(store.outbox.size, 0);
});

test("conflicts and rejections stay until a person acts", async () => {
  const store = new MemorySyncStore();
  const transport = server({
    results: (ops) => ops.map((o, i) => i === 0
      ? { opId: o.opId, ok: false, status: "conflict", conflict: { currentVersion: 3, conflictId: "c-1" } }
      : { opId: o.opId, ok: false, status: "rejected", error: { kind: "validation", message: "invalid" } }),
  });
  const engine = new SyncEngine({ store, transport, context, buckets: [] });
  await engine.enqueue(op(1));
  await engine.enqueue(op(2));
  const run = await engine.sync();
  assert.equal(run.state, "attention");
  assert.equal(run.counts.conflict, 1);
  assert.equal(run.counts.needsAttention, 1);
  assert.equal(store.outbox.get("op-1").conflictId, "c-1");
  const again = await engine.sync();
  assert.equal(again.pushed, 0);
  assert.equal(transport.calls.push.length, 1, "settled entries are not resent automatically");
});

test("pulls resume from the stored cursor and restart after expiry", async () => {
  const store = new MemorySyncStore();
  const row = { id: "j1", version: 2, title: "A" };
  const transport = server({
    pages: [
      { protocolVersion: 2, bucket: "b", environment: "production", mode: "snapshot", changes: [{ table: "jobs", entityId: "j1", op: "upsert", version: 2, row }], cursor: "s.5.1.-", hasMore: true },
      { protocolVersion: 2, bucket: "b", environment: "production", mode: "changes", changes: [], cursor: "c.4.99", hasMore: false },
      { status: 410, code: "SYNC_CURSOR_EXPIRED", message: "expired" },
      { protocolVersion: 2, bucket: "b", environment: "production", mode: "snapshot", changes: [], cursor: "c.9.1", hasMore: false },
    ],
  });
  const engine = new SyncEngine({ store, transport, context, buckets: ["branch:main"] });
  const first = await engine.sync();
  assert.equal(first.pulled, 1);
  assert.equal(store.rows.get("jobs").get("j1").title, "A");
  assert.equal(await store.cursor("branch:main"), "c.4.99");
  await engine.sync();
  assert.deepEqual(transport.calls.pull, [null, "s.5.1.-", "c.4.99", null]);
  assert.equal(store.rows.get("jobs").has("j1"), false, "an expired bucket is re-downloaded from scratch");
  assert.equal(await store.cursor("branch:main"), "c.9.1");
});

test("a page from another environment is never applied", async () => {
  const store = new MemorySyncStore();
  const transport = server({ pages: [{ protocolVersion: 2, bucket: "b", environment: "sandbox", mode: "snapshot", changes: [{ table: "jobs", entityId: "x", op: "upsert", version: 1, row: { id: "x" } }], cursor: "c.1.1", hasMore: false }] });
  const engine = new SyncEngine({ store, transport, context, buckets: ["branch:main"] });
  const run = await engine.sync();
  assert.equal(run.state, "error");
  assert.equal(store.rows.size, 0);
});

test("an expired session asks for sign-in and keeps the queue", async () => {
  const store = new MemorySyncStore();
  const transport = { async push() { throw { status: 401, message: "expired" }; }, async pull() { throw { status: 401, message: "expired" }; } };
  const engine = new SyncEngine({ store, transport, context, buckets: [] });
  await engine.enqueue(op(1));
  const run = await engine.sync();
  assert.equal(run.authRequired, true);
  assert.equal(store.outbox.get("op-1").attempts, 0);
  assert.equal(run.counts.pending, 1);
});
