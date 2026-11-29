import assert from "node:assert/strict";
import test from "node:test";
import {
  SYNC_POLICY,
  conflictingFields,
  decideOutboxAction,
  decodeSyncCursor,
  encodeSyncCursor,
  formatSyncBucket,
  parseSyncBucket,
  syncBackoffMs,
} from "../src/sync.ts";

test("buckets parse only the two known shapes", () => {
  assert.deepEqual(parseSyncBucket("branch:douala-main"), { kind: "branch", branchPublicId: "douala-main" });
  const user = "0b7f1c62-5c1e-4f55-9d6a-2b1f6a0e8c11";
  assert.deepEqual(parseSyncBucket(`tech:${user}`), { kind: "tech", userId: user });
  for (const bad of ["", "branch:", "org:x", "tech:not-a-uuid", "branch:A B", "branch:x:y"]) {
    assert.equal(parseSyncBucket(bad), null, bad);
  }
  assert.equal(formatSyncBucket({ kind: "branch", branchPublicId: "x1" }), "branch:x1");
});

test("cursors round-trip and reject tampering", () => {
  const snapshot = { mode: "snapshot", watermark: 912, tableIndex: 2, afterId: "0b7f1c62-5c1e-4f55-9d6a-2b1f6a0e8c11" };
  assert.deepEqual(decodeSyncCursor(encodeSyncCursor(snapshot)), snapshot);
  const first = { mode: "snapshot", watermark: 5, tableIndex: 0, afterId: null };
  assert.deepEqual(decodeSyncCursor(encodeSyncCursor(first)), first);
  const changes = { mode: "changes", tx: 1200, seq: 44 };
  assert.deepEqual(decodeSyncCursor(encodeSyncCursor(changes)), changes);
  for (const bad of ["c.1", "c.-1.2", "s.1.2.drop table", "x.1.2", "c.01.2", "c.1.2.3"]) {
    assert.equal(decodeSyncCursor(bad), null, bad);
  }
});

test("conflicting fields are the ones the server holds differently", () => {
  assert.deepEqual(
    conflictingFields(
      { status: "completed", description: "same", scheduledAt: "2026-11-29T08:00:00.000Z" },
      { status: "canceled", description: "same", scheduledAt: new Date("2026-11-29T08:00:00Z") },
    ),
    ["status"],
  );
  assert.deepEqual(conflictingFields({ b: 1, a: 2 }, null), ["a", "b"]);
});

test("backoff grows exponentially with jitter and is capped", () => {
  assert.equal(syncBackoffMs(1, () => 0.5), 1_000);
  assert.equal(syncBackoffMs(3, () => 0.5), 4_000);
  assert.equal(syncBackoffMs(50, () => 1), SYNC_POLICY.retryMaxMs);
  assert.equal(syncBackoffMs(1, () => 0), 250);
});

test("outbox decisions never drop work silently", () => {
  assert.deepEqual(decideOutboxAction({ status: "accepted" }, 1), { action: "synced" });
  assert.deepEqual(decideOutboxAction({ status: "duplicate" }, 3), { action: "synced" });
  assert.deepEqual(
    decideOutboxAction({ status: "conflict", conflict: { currentVersion: 4, conflictId: "c1" } }, 1),
    { action: "conflict", conflictId: "c1" },
  );
  assert.equal(decideOutboxAction({ status: "rejected", error: { kind: "validation", message: "bad" } }, 1).action, "needs_attention");
  assert.equal(decideOutboxAction({ status: "deferred" }, 2, () => 0.5).action, "retry");
  assert.equal(decideOutboxAction({ status: "deferred" }, SYNC_POLICY.deadLetterAfterAttempts).action, "dead_letter");
});
