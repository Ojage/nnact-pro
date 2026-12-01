# ADR 0064: Personal identities and organization memberships

- **Status:** Accepted (owner decision, 2026-12-01)
- **Date:** 2026-12-01
- **Amends:** [ADR 0062](0062-onboarding-and-invitations.md) (registration and invitations)

## Context

A `users` row belonged to one organization and carried both the person's login (email, phone, password) and their place in that organization (role, branch access, active state). An email was unique among active users across the whole server, so one person could not work for two companies, and an owner who wanted a second company needed a second account. The owner chose the model Google Cloud and Slack use: one personal login, many organization memberships.

## Decision

### Model

- **`identities`** (migration 0070): one row per person. Email (unique, case-insensitive, optional), phone (unique, optional), name, password hash, email and phone verification times, and `status` (`active` or `suspended`). Not tied to any organization.
- **Membership = the existing `users` row**, now with `identity_id`. Role, branch access and branch memberships, title, active state and sandbox access stay on it. Keeping the row (and its id) as the membership means every foreign key to `users` (jobs.assigned_to, appointments, audit events, agent runs, refresh tokens, ...) stays valid and no history is rewritten. One membership per identity per organization (`users_org_identity_idx`).
- `users.email`, `phone`, `name` and `password_hash` remain as copies so existing readers keep working; the identity is the source of truth for credentials. Email is now unique per organization among active memberships (`users_org_email_active_idx`), replacing the server-wide index.
- Sandbox shadow memberships (ADR 0061) point at the same identity as the person's production membership.
- Customer accounts (`customer_accounts`, `customer_account_links`) are unchanged and separate.

### Backfill

Each existing person is keyed by real email, else phone, else the row itself. Rows with the same key become memberships of one identity; its credentials come from the most recent active row with a password. A phone shared by two different emails stays with the most recent active identity. When one person has two rows in the same organization (an old inactive one), only the most recent active row is linked. Placeholder emails (`@phone-only.invalid`) never become identity emails. Shadow rows inherit their person's identity; AI agent rows get none. Any row the backfill could not link is upgraded on its first successful sign-in.

Note: `0037_reuse_deleted_user_emails.sql` is not listed in the migration journal, so the migrator never applied it; 0070 drops the old index in either shape.

### Sessions

- Sign-in (`POST /auth/login`, OTP, password reset) authenticates the **identity**.
- With one active production membership the person is signed straight in. With several, the response is `{ organizationRequired, memberships, selectionToken }`; the client shows a picker and calls `POST /auth/select-organization`. A five-minute `selectionToken` (audience `identity-select`) proves the password step and is never accepted as a staff session. `membershipId` may also be passed on login.
- `GET /auth/memberships` and `POST /auth/switch-organization` serve the organization switcher.
- The access token carries `identityId` and the active membership (`userId`, `orgId`, `role`). On **every request** the server re-reads the membership (cached five seconds, cleared when an owner changes a member): it must exist in that organization, be active, still have the token's role, and its identity must not be suspended. Otherwise `401 SESSION_REVOKED`, so a revoked or suspended membership, or a role change, takes effect at once. Roles and branch access always come from the membership row, never from the client.
- Refresh tokens belong to the membership; refresh re-checks the membership and the identity.

### Onboarding

- **Registration** stays one screen. Completing it creates the identity, the organization, its Main Branch and the owner membership in one transaction. If the phone or email already belongs to an identity, the API answers `409 SIGN_IN_REQUIRED`; the person signs in and calls `POST /api/onboarding/organizations` with the same kind of idempotency key, which creates the company and an owner membership under their identity.
- **Invitations** target a phone or email in one organization. Accepting attaches a membership to the existing identity after its password is checked, or creates the identity. The preview says whether an account exists, so the app asks for the right password. Already being an active member is a `409`.

## Consequences

- One person can own one company and work as a technician in another, with separate roles, branches and data.
- Editing a member's email or phone inside an organization changes only that membership's copy; changing one's own login details needs an account settings screen (not built yet).
- The technician app and the console must handle `organizationRequired` after sign-in and offer the switcher when a person has several memberships.
