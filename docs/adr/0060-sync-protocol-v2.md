# ADR 0060: Sync protocol v2: idempotency ledger, conflict review, change-feed pulls

- **Status:** Accepted
- **Date:** 2026-11-29
- **Builds on:** [offline-first architecture §4–§5, §9](../architecture/offline-first-architecture.md), [offline-onboarding-tenancy brief §3](../product/offline-onboarding-tenancy-brief.md)

## Context

`POST /api/sync` (v1) applied ops with optimistic `version` checks, role checks and branch scope, but it did not remember accepted `opId`s: a resent create failed on the primary key and a resent update was answered as a conflict against its own write. A stale op was answered `conflict` and dropped by the client, so offline work could be lost. There was no way to download data: devices fetched screens one endpoint at a time.

The architecture paper leaves several points open. This ADR records what was built and the choices it made.

## Decision

### Push

`POST /api/sync` with `protocolVersion: 2` (or a `context`) uses the v2 path in `modules/sync/application/push.ts`. The v1 path without either is unchanged.

- **Idempotency ledger** (`sync_operations`, key `(org_id, op_id)`). An accepted op is recorded in the same transaction as its write. A resend is answered `duplicate` with the original version. Reusing an `opId` for a different record is `rejected`. A create whose client-generated id already exists is a `duplicate`.
- **Per-record serialization**: a transaction-scoped advisory lock on `org:entity` makes the version check and the write see the same row.
- **Causal order**: `dependsOn` lists opIds that must already be in the ledger. Otherwise the op is `deferred` and the client retries.
- **Results**: `accepted`, `duplicate`, `conflict`, `rejected`, `deferred`. The paper's `quarantined` needs device enrollment and leases, which are not built yet.
- **Environment check**: an op batch whose `context.environment` differs from the session's environment is refused with `409 SYNC_ENVIRONMENT_MISMATCH`, so sandbox work can never upload into production.

### Conflicts: no blind last-write-wins

A stale op (its `baseVersion` is behind the row) is **rebased** only when `domain/conflict-policy.ts` proves it safe: the client sends `baseValues` (what it saw at `baseVersion`) for every field it changes and every *guard field* of the table, and the server still holds those values. Guard fields are the ones that decide who does what, when and for how much: `jobs.status/assignedTo/scheduledAt/customerId/total`, `appointments.startsAt/endsAt/technicianId/jobId`, `line_items.jobId/quantity/unitPrice/unitCost`. Invoices, payments and estimates never merge.

Every other stale op becomes a **review item** (`sync_conflicts`), keeping the client payload, the server row at that moment and the conflicting fields. A technician's change to a job reassigned meanwhile is a review item with reason `reassigned`, not a silent rejection. Owners and dispatchers (limited to their branches) list them at `GET /api/sync/conflicts` and decide with `POST /api/sync/conflicts/:id/resolve`:

- `apply_client` re-applies the client's fields (all, or the chosen `fields`) **with the resolver's own role**, so the state machine and permissions still apply;
- `keep_server` discards the client's change.

The decision is written to the ledger under the original `opId` (so the device's next resend reads `duplicate` and its outbox entry settles) and to `audit_events`.

### Pull: buckets, snapshot then change feed

`GET /api/sync/pull?bucket=…&after=…&limit=…`:

- Buckets: `branch:<publicId>` (owners, dispatchers, secretaries with access to that branch) and `tech:<userId>` (only the technician themself: assigned jobs open or changed in the last 30 days, their customers, appointments and line items; no money tables). Technicians cannot pull a branch bucket. The paper's `org:reference` and `ledger` buckets come with the price book cache and EOD work.
- **Change feed**: triggers on the seven syncable tables write `sync_changes`. Triggers rather than application code, so every write path (REST routes, sync, agents, worker) feeds it.
- **Cursors** order by `(tx_id, seq)` and only read rows from transactions older than `pg_snapshot_xmin(pg_current_snapshot())`. A `bigserial` alone is not safe: a transaction can take a lower sequence number and commit after a reader has moved past it. Long-running transactions delay visibility; they never cause loss.
- A pull with no cursor starts a **snapshot** (rows the bucket holds now, table by table, keyset-paged), records the xmin watermark, then hands over to the change feed from that watermark. Replaying a change already in the snapshot is harmless because clients apply rows by version.
- A job leaving a technician's route (reassigned) is sent as `delete` with `reason: out_of_scope`. A job entering it brings its customer and linked rows.
- `sync_changes` is pruned by age (`pruneSyncChanges`); `sync_retention` records how far, and an older cursor gets `410 SYNC_CURSOR_EXPIRED` so the client starts a new snapshot.
- Customers have no branch column. A branch bucket holds the customers with a job in that branch, plus customers with no job yet. Shared customers across branches (paper §14 q4) stay open.

`GET /api/sync/events` is an SSE wake-up (the Agent Office pattern, polled from the feed head every 5 s). It never carries data; polling remains the safety net.

### Devices and health

`sync_devices` keeps per-device cursors and the health beacon (`POST /api/sync/devices/health`: pending, oldest pending, dead-letter and conflict counts, versions). Owners read it at `GET /api/sync/devices`. It goes only to the tenant's own server.

### Client rules (shared)

`packages/shared/src/sync.ts` holds the rules every client uses: bucket and cursor codecs, `conflictingFields`, exponential backoff with full jitter, and `decideOutboxAction`, which never drops work: rejections become *needs attention*, exhausted retries become *dead letter*, both kept until a person acts. The UI states are `saved_locally`, `waiting_to_sync`, `syncing`, `synced`, `sync_failed`, `conflict`, labelled in English and French.

## Consequences

- Resends are safe, so clients retry freely after timeouts and restarts.
- Every write to a syncable table costs one extra insert (the change row). This is cheap next to the write, and it is the price of never missing a change.
- Device enrollment, signed batches, leases, `quarantined`, number blocks and the cash ledger (paper §7–§8) are still to do; until then the session token is the device's authority.
