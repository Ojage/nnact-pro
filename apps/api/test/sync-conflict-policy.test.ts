import assert from "node:assert/strict";
import { test } from "node:test";
import { decideRebase } from "../src/modules/sync/domain/conflict-policy.js";

const current = { title: "Office", description: "old", status: "scheduled", assignedTo: "u1", scheduledAt: null, customerId: "c1", total: 0 };
const guards = { status: "scheduled", assignedTo: "u1", scheduledAt: null, customerId: "c1", total: 0 };

test("rebases when the server left the changed and guard fields alone", () => {
  assert.deepEqual(
    decideRebase({ table: "jobs", opType: "update", payload: { description: "new" }, baseValues: { ...guards, description: "old" }, current }),
    { rebase: true },
  );
});

test("never rebases without base values, on money tables, or for deletes", () => {
  assert.equal(decideRebase({ table: "jobs", opType: "update", payload: { description: "x" }, baseValues: undefined, current }).rebase, false);
  assert.equal(decideRebase({ table: "invoices", opType: "update", payload: { total: 1 }, baseValues: { total: 0 }, current: { total: 0 } }).rebase, false);
  assert.equal(decideRebase({ table: "jobs", opType: "delete", payload: {}, baseValues: {}, current }).rebase, false);
});

test("a server change to a guard field blocks the rebase", () => {
  const decision = decideRebase({
    table: "jobs",
    opType: "update",
    payload: { description: "new" },
    baseValues: { ...guards, assignedTo: "u2", description: "old" },
    current,
  });
  assert.deepEqual(decision, { rebase: false, reason: "server_changed_field" });
  assert.deepEqual(
    decideRebase({ table: "jobs", opType: "update", payload: { description: "new" }, baseValues: { description: "old" }, current }),
    { rebase: false, reason: "missing_base_value" },
  );
});
