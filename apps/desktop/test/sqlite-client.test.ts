import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { SqlSyncStore, migrateSqlSyncStore } from "@nnact/shared";
import type { SyncOpV2DTO } from "@nnact/shared";
import { openSqlClient } from "../src/main/sqlite-client.js";

test("the shared sync store runs on the desktop's built-in SQLite and keeps the outbox across restarts", async () => {
  const dir = mkdtempSync(join(tmpdir(), "nnact-sqlite-"));
  const file = join(dir, "branch.sqlite");
  try {
    const first = openSqlClient(file);
    await migrateSqlSyncStore(first.client);
    const op = { opId: "11111111-1111-4111-8111-111111111111", entity: "job", entityId: "22222222-2222-4222-8222-222222222222", action: "update", payload: { status: "done" }, baseVersion: 1, createdAt: new Date(0).toISOString() } as unknown as SyncOpV2DTO;
    await new SqlSyncStore(first.client).enqueue(op, 0);
    first.close();

    const second = openSqlClient(file);
    await migrateSqlSyncStore(second.client);
    const store = new SqlSyncStore(second.client);
    assert.equal((await store.counts()).pending, 1);
    assert.equal((await store.due(Date.now(), 10))[0]?.op.opId, op.opId);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a failed transaction leaves nothing behind", async () => {
  const dir = mkdtempSync(join(tmpdir(), "nnact-sqlite-"));
  try {
    const { client, close } = openSqlClient(join(dir, "t.sqlite"));
    await client.execAsync("CREATE TABLE t (x INTEGER)");
    await assert.rejects(
      client.withTransactionAsync(async () => {
        await client.runAsync("INSERT INTO t VALUES (?)", [1]);
        throw new Error("power cut");
      }),
    );
    assert.deepEqual(await client.getAllAsync("SELECT x FROM t", []), []);
    close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
