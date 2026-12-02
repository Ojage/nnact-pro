# ADR 0061: The persistent sandbox is a linked organization

- **Status:** Accepted
- **Date:** 2026-12-01
- **Implements:** §5 (persistent sandbox) of the [offline-onboarding-tenancy brief](../product/offline-onboarding-tenancy-brief.md)

## Context

Each organization needs a production environment and a permanent sandbox that never share mutable records, where each person chooses their own environment, owners control who may use it, and a reset never touches production. Adding an `environment` column to every business table (more than a hundred) and to every query would be large and easy to get wrong: one missed filter leaks training data into an invoice or a report.

## Decision

- **A sandbox is its own organization** (`orgs.environment = 'sandbox'`, `orgs.production_org_id` → its production organization, at most one per organization, migration 0067). Every query in NNACT Pro is already scoped by `org_id`, so sandbox and production data cannot meet in reports, invoices, portals, sync buckets or exports, by construction. The sandbox gets its own Main Branch through the existing trigger.
- **People work in it through shadow memberships**: a `users` row in the sandbox organization with `production_user_id` and the same identity (ADR 0064), no password and a reserved `@sandbox.invalid` address. The shadow mirrors the person's production role.
- **Owners control it** (`sandbox_settings`, `/api/environments/sandbox/*`): turn it on (first time: create, provision owners and granted staff, load sample data), turn it off (data kept, every sandbox session ends, everyone's preference returns to production), grant or withdraw access per person, reset (with or without sample data), and review activity. Owners always have access.
- **Each person chooses independently** (`POST /api/environments/select`). The choice is saved on their membership (`users.preferred_environment`), so it follows them across the console, desktop and apps; sign-in and refresh mint the token for it. A sandbox token carries `env: "sandbox"`, `homeOrgId` and `homeUserId`, derived on the server only. On every request the server re-checks that the sandbox is still enabled, still this organization's current sandbox, and that the person still has access; otherwise `401 SANDBOX_SESSION_INVALID`.
- **Reset** deletes only the linked sandbox organization (after checking it is a sandbox linked to the caller's organization) and creates a fresh one. Production rows are never in scope. Sandbox data is never deleted by a trial ending; there is no trial coupling at all.
- **Side effects**: every request runs in an async context that knows its environment. SMS, email, push, WhatsApp, plugin webhooks, social publishing, growth campaigns and card checkout ask `externalEffectsBlocked()` first; in the sandbox the effect is simulated, nothing is sent, and the simulation is recorded in `audit_events` as sandbox activity. Card checkout in the sandbox answers `409 SANDBOX_SIMULATED`; payments there are recorded manually and belong to a sandbox organization, so they are simulated by definition. Real customers cannot sign up into a sandbox organization.
- **Sync**: a batch whose `context.environment` differs from the session's is refused, so sandbox work never uploads into production or the reverse (ADR 0060). Devices keep a separate local store per organization and environment.
- **Sample data** (`modules/environments/domain/sample-data.ts`): five Douala and Yaoundé customers, their equipment, seven refrigeration, HVAC, electrical and solar jobs across every status, line items, appointments, estimates, two invoices and one cash payment, in FCFA. It is only ever written to an organization whose environment is `sandbox`.

## Consequences

- Isolation does not depend on remembering an environment filter in each query.
- A reset gives the sandbox a new organization id; open sandbox sessions end and people select the sandbox again.
- Background jobs that act for a sandbox organization outside a request should pass its id to `externalEffectsBlocked(effect, orgId)`; the shared senders already check the request context.
- Still to do: an environment banner and switch in the console and apps, and test accounts for the customer app (customer sandbox testing currently goes through sandbox portal links).
