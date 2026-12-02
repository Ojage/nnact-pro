# ADR 0063: Branch management and branch-level authorization

- **Status:** Accepted
- **Date:** 2026-11-29
- **Implements:** ONB-03 of the [offline-onboarding-tenancy brief](../product/offline-onboarding-tenancy-brief.md)
- **Builds on:** migrations 0060–0064 (branches, memberships, branch-scoped jobs)

## Context

Branches existed as a name inside an organization, with `users.branch_access` (`all` or `specific`) and `branch_memberships`. Jobs and job-linked records were already scoped by branch on the server (`platform/tenancy`). Owners could create a branch by name only, and `canAddBranch` was off.

## Decision

- **Branch record** (migration 0069): code (unique per organization, upper-case), address, city, latitude and longitude, phone, email, operational `status` (`active` or `inactive`), `manager_user_id`, and branch-level `settings` (JSON, layered over the organization's). A branch never gets its own legal or financial identity: invoices, numbering and registration stay on the organization.
- **Endpoints** (organization module): `GET /api/branches` (details of the branches the caller may see), `GET /api/branches/:id` (with staff), `POST /api/branches` (create with details, manager and existing staff; idempotent by name), `PATCH /api/branches/:id`, `POST /api/branches/:id/staff` (`add` / `remove`), `GET /api/branches/summary` (branch-level figures: open jobs, completed in 30 days, invoiced and paid totals). Writes stay owner-only through the platform authorization guard.
- **Access rules**:
  - Owners and `all` staff see every branch; `specific` staff only their memberships. Branch reports follow the same rule, so cross-branch reporting is exactly organization-wide access. Technicians get no branch reports.
  - An **inactive** branch keeps its records. Owners still see it; nobody else can select it, so no new work lands there. The default (Main) branch cannot be deactivated.
  - A manager must be an active owner, dispatcher or secretary of the organization. A manager or staff member with specific access is given membership of the branch; staff with all-branch access need none.
  - People and branches from another organization are rejected, and another organization's branch ids answer 404.
- **Audit**: branch creation, updates, activation changes, staff changes and per-user branch-access changes are written to `audit_events`.

`branch_manager` is not a new role. Managing a branch is an attribute of a person who already has an office role; giving managers delegated rights (inviting staff to their branch, approving conflicts there) is left for the owner to decide.

## Consequences

- Owners can grow to several branches without mixing records, and every check stays on the server.
- Customers remain organization-level records (no `branch_id`). Branch buckets and branch reports reach customers through jobs. Whether customers should become branch-owned with shared links is still open (architecture §14 q4).
