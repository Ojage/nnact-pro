# Offline-first: what is done, and the plan for the rest

Companion to [offline-first-architecture.md](offline-first-architecture.md). Status as of 2026-12-02.

**Working rule for this plan (requested):** write all the code for a work package first. Only then compile, typecheck, test and drill. Verification runs per package, in §4.

## 1. Where we are

| Architecture part | Done | Missing |
|---|---|---|
| **Sync protocol v2** (§5) | Push with idempotent ops and conflict classes, `GET /api/sync/pull` for `branch:` and `tech:` buckets (snapshot + change phases), `GET /api/sync/events` (SSE wake-up), conflicts API, device health beacon API (ADR 0060) | `org:reference` and `branch:ledger` buckets, `426` version-skew handling, quarantine outcome, hash chain |
| **Field devices** | `apps/mobile` on v2 (SQLite mirror, outbox, media queue) | Lease enforcement, enrollment keys |
| **Branch Node (desktop)** | Electron app, browser sign-in (PKCE), encrypted session, built-in SQLite mirror and outbox, first-run download, installers and auto-update (ADR 0065) | **The console still loads from the Region**, so it does not work offline yet. Local runtime, backups, integrity checks, encryption at rest, utility process |
| **Identity & tenancy** | Personal identity and memberships, branches, sandbox orgs (ADRs 0061–0064) | Postgres RLS on tenant tables, ownership classes recorded per table |
| **Trust & ops** | Health probes, backups (`scripts/backup.sh`), devices health API | Device enrollment and revocation, offline leases, Devices page, Sync conflicts inbox in the console, SLO metrics and alerts, signed releases |
| **Money & end of day** (§6, §8) | Finance routes, petty cash, mobile-money flows (online only) | Append-only ledger, invoice number blocks, cash limits, business-day state machine, payment-pending reconciliation |
| **Live screens** | SSE wake-ups exist for devices | Console screens do not refresh from sync events, so another device's change only shows after a reload |

## 2. Decisions needed before coding (§14 of the architecture)

The plan uses these defaults unless you change them:

1. **Offline cash limit:** per role, per business day. Owner: unlimited. Dispatcher or secretary: 500,000 XAF. Technician: 200,000 XAF. Owners can edit these in Settings.
2. **Lease length:** 72 h for a desktop, 24 h for a phone. Renewed on every contact.
3. **Invoice number block:** 50 numbers per desktop. Unused numbers on a lost device are voided and audited.
4. **Shared customers:** one org-level record. An edit from another branch becomes a suggestion on the owning branch.
5. **Fiscal registration:** none for now. Offline invoices are final when issued, with a hook for "issued pending registration" later.
6. **Local runtime:** **Option B** (§12). Domain rules move into `packages/domain` and run in both places.
7. **Encryption at rest on the desktop:** SQLCipher through `better-sqlite3-multiple-ciphers` (a prebuilt native module), with the key wrapped by `safeStorage`. It replaces `node:sqlite` on the desktop only.

## 3. Work packages, in build order

Each package lists the code to write. Every package ends in §4's verification step; no compiling or testing happens until that package's code is complete.

### WP1. Live sync on every console screen (first, because you will test it now)
- `apps/web/lib/live-sync.ts`: one SSE subscription to `/api/sync/events` per session, with reconnect and backoff, falling back to polling every 30 s.
- Map bucket and table changes to RTK Query tags (`Job`, `Customer`, `Invoice`, `Estimate`, `Appointment`, `LineItem`, `Payment`), and invalidate only what changed.
- `SyncStatus` chip in the top bar, in words: Offline, Syncing, Up to date, Attention required, Backup overdue.
- API: emit events for writes made through ordinary HTTP routes too, not only `/api/sync` pushes, so a web edit updates phones and other browsers.

### WP2. Ownership classes and RLS (Phase 0)
- `packages/db/src/ownership.ts`: every tenant table mapped to B, L, O, R or D. A parity check fails CI when a new table has no class.
- Migration `0072_rls.sql`: enable RLS on every tenant table, with `org_id = current_setting('app.org_id')` policies (and `branch_id` where branch-owned). The API sets `app.org_id` per transaction in `platform/db`.
- ADR 0066: ownership classes.

### WP3. `packages/domain`: one rule, two places (§12 option B)
- Move these rules out of the route handlers into pure functions over a `DomainStore` port:
  - job state machine and transitions;
  - line-item and invoice totals;
  - estimate options;
  - customer and site validation;
  - appointment conflicts;
  - cash receipt rules.
- Region adapter: Drizzle/Postgres. Desktop adapter: SQLite mirror. The API routes call the same functions.

### WP4. Desktop local runtime: the fully offline console
- **Utility process** (`src/runtime/`): owns SQLite (SQLCipher), the sync engine and the local API. The renderer never touches the database.
- **Local API** on `127.0.0.1`, with the same paths and shapes as the Region's (`/api/jobs`, `/api/customers`, and so on) for the core modules. Reads come from the mirror; writes run the `packages/domain` rule, then the mirror, then the outbox. Anything Region-only returns `503 NEEDS_REGION` with a clear message.
- **Bundled console:** the desktop build of `apps/web` (Next standalone output behind `NNACT_DESKTOP_BUILD`) runs locally. The API base becomes runtime-configurable (`window.nnactDesktop.apiBase`), and the console shows "Offline: changes will sync" banners.
- **Online passthrough:** while connected, requests that are not in the offline slice proxy to the Region with the app's token.
- Add `org:reference` to the pull: price book, catalog, service plans, users, roles, templates and settings, each with its "as of" version.

### WP5. Device trust: enrollment, leases, tamper evidence (§7)
- Migration `0073_devices.sql`: `devices` (public key, branch, approver, revoked_at), `device_leases`, `device_chain_heads`.
- Enrollment:
  - The desktop and phone generate an Ed25519 key pair; the desktop wraps it with `safeStorage`, the phone uses its keystore.
  - The browser sign-in approves the device.
  - **Settings → Devices** page: list, rename, revoke.
- Leases: the Region signs `{deviceId, branchId, userIds, roles, capabilities, cashLimit, invoiceNumberBlock, priceBookVersion, notBefore, expiresAt}`. It renews on contact. Once a lease expires, the device is read-only, except that cash receipts are still allowed.
- Signed batches carry `prevHash`. The Region checks them against the stored chain head; a gap, fork or revoked device sends the batch to **quarantine**, shown in a Quarantine review.
- ADR 0067: device trust and leases.

### WP6. Money and end of day (§6, §8, Phase 3)
- Migration `0074_ledger.sql`:
  - `ledger_entries`: append-only, enforced by a trigger that blocks UPDATE and DELETE. Reversals are new entries.
  - `invoice_number_blocks`.
  - `business_days`, with the states OPEN, LOCALLY_CLOSED, REGION_ACCEPTED, RECONCILED and NEEDS_REVIEW.
- Cash receipts, petty cash and advances become ledger ops. Every posting must balance.
- Invoices issued offline take their number from the leased block. Corrections are credit notes.
- Mobile money and cards show **Payment pending** until the provider callback or status poll arrives. Idempotency keys apply per request.
- End-of-day screen:
  - local close requires a balanced ledger, every job's status explained, and a verified backup;
  - escalation banners at 24, 48 and 72 h;
  - an owner can reopen a day.

### WP7. Desktop resilience: backups, power cuts, restore (§8)
- Online backup every 15 minutes to a second path, plus an end-of-day snapshot, age-encrypted, written to removable media when present and uploaded to the Region.
- `PRAGMA quick_check` at startup, with automatic restore from the last good snapshot and a report for the owner.
- A "Last off-device copy" indicator on the home screen.
- Restore flow: new device ID, re-enrollment and outbox replay, with owner approval, all audited.
- Local schema migrations run in one transaction at startup, after a pre-migration backup.

### WP8. Version skew and rollout (§11)
- The Region supports protocol N-2 for 60 days. Older clients receive `426 Upgrade Required` only after their pending ops are accepted.
- Per-org feature flags for each work package. NHARM's Main Branch is the canary.

### WP9. Reliability and observability (§9)
- `/metrics` in Prometheus format: sync acceptance latency, oldest pending op, pull freshness, zero-loss counter, payment terminal-state age.
- Burn-rate alert rules in `infra/alerts/` for self-hosters.
- **Branches & devices** status page: pending ops, last push and pull, last backup, app version, lease expiry.

### WP10. AI agents and offline (§10)
- Agent outputs carry a "based on branch data up to …" freshness label.
- Approving a proposal offline produces a `command` op. The Region re-validates it, and if anything changed, the approval becomes a conflict review item.

### WP11. Release integrity (§7.4)
- Windows Authenticode signing (needs a certificate: `CSC_LINK`, `CSC_KEY_PASSWORD`).
- SLSA provenance and cosign signatures on installers and images.
- Update metadata signed TUF-style, with a mirrorable feed for self-hosters.

### WP12. Branch hub on the LAN (Phase 5, last)
- One PC serves the branch; other PCs become thin clients over the LAN. Includes a failover runbook and migration from a single-PC branch.

## 4. Verification, after each package's code is written

| Package | Gate |
|---|---|
| All | Typecheck every app, `pnpm arch:check`, unit tests, and a migration rehearsal on a throwaway Postgres |
| WP1 | Two browsers and a phone: an edit on one appears on the others within 5 s; with SSE blocked, it appears within 30 s |
| WP2 | RLS test per tenant table: a session for org A reads zero rows of org B |
| WP4 | Desktop with the network unplugged: create a customer, book a job, add line items, record cash, close the app, reopen, reconnect. Everything syncs with 0 lost and 0 duplicated |
| WP5 | A revoked device's ops are quarantined; a tampered batch is quarantined; an expired lease means read-only plus cash |
| WP6 | Reconciliation suite: every payment reaches a terminal state; the ledger balances to zero difference |
| WP7 | Power-cut drill (kill the process mid-write) followed by `quick_check` and restore; 72 h unplugged drill |
| Chaos | 10,000 ops over a flaky network: 0 lost, 0 duplicated (Phase 1 gate) |

## 5. Suggested order and size

WP1 (small) → WP2 (medium) → WP3 (large) → WP4 (large) → WP5 (medium) → WP6 (large) → WP7 (medium) → WP8 + WP9 (medium) → WP10 (small) → WP11 (needs a certificate) → WP12 (later).

WP1 makes your production test of "live sync on every screen" meaningful right away. WP3 and WP4 are what turn the desktop app into a truly offline console.
