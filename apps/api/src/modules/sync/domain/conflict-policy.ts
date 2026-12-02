// Per-domain conflict policy for sync protocol v2 (docs/adr/0060-sync-protocol-v2.md).
//
// A stale op (its baseVersion is older than the row) is applied automatically
// only when the server has not touched any field the op changes, nor any of
// the table's guard fields (status, assignment, schedule, money). Everything
// else becomes a review item a person resolves. There is no blind
// last-write-wins anywhere: money tables never merge.
import { conflictingFields } from "@nnact/shared";
import type { RebaseDecision, RebaseInput } from "./conflict-policy.types.js";
export type { RebaseDecision, RebaseInput } from "./conflict-policy.types.js";

/** Fields that decide who does what, when, for how much. A change to any of them on the server blocks a rebase. */
export const GUARD_FIELDS: Readonly<Record<string, readonly string[]>> = {
  jobs: ["status", "assignedTo", "scheduledAt", "customerId", "total"],
  appointments: ["startsAt", "endsAt", "technicianId", "jobId"],
  line_items: ["jobId", "quantity", "unitPrice", "unitCost"],
  customers: [],
};

/** Financial records: always reviewed by a person, never merged. */
export const NEVER_MERGE_TABLES: ReadonlySet<string> = new Set(["invoices", "payments", "estimates"]);

export function decideRebase(input: RebaseInput): RebaseDecision {
  if (input.opType !== "update") return { rebase: false, reason: "not_update" };
  if (NEVER_MERGE_TABLES.has(input.table) || !(input.table in GUARD_FIELDS)) {
    return { rebase: false, reason: "never_merge" };
  }
  const base = input.baseValues;
  if (!base) return { rebase: false, reason: "no_base_values" };
  const watched = new Set([...Object.keys(input.payload), ...(GUARD_FIELDS[input.table] ?? [])]);
  const expected: Record<string, unknown> = {};
  for (const field of watched) {
    if (!(field in base)) return { rebase: false, reason: "missing_base_value" };
    expected[field] = base[field];
  }
  return conflictingFields(expected, input.current).length === 0
    ? { rebase: true }
    : { rebase: false, reason: "server_changed_field" };
}
