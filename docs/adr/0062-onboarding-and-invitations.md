# ADR 0062: Self-service registration and staff invitations

- **Status:** Accepted
- **Date:** 2026-11-29
- **Implements:** ONB-01 and ONB-02 of the [offline-onboarding-tenancy brief](../product/offline-onboarding-tenancy-brief.md)

## Context

`POST /api/auth/register` created an organization and its owner from an email and password in one call. It had no phone, no contact verification and no protection against a retried request creating a second company. Team members were created by the owner with a printed temporary password. The brief asks for registration by phone (email where available), resumable onboarding that never duplicates organizations, and invitations by phone or email with expiry, revocation, resending and server-enforced branch access.

## Decision

A new `onboarding` module owns registration, invitations and setup progress. Staff sessions moved to `platform/auth/staff-session.ts` so sign-in, registration, invitation acceptance and environment switching mint tokens the same way.

### Registration (ONB-01)

1. The client generates a secret **registration key** (at least 128 bits, base64url) and keeps it until the flow ends. The server stores only its SHA-256 hash (`business_registrations.key_hash`, unique).
2. `POST /api/onboarding/registrations` validates the input, refuses a phone or email that already has an active account, and sends a 6-digit code through the existing OTP service (purpose `registration`): SMS when a provider is configured, otherwise email. Resubmitting the same key returns the same registration.
3. `POST /api/onboarding/registrations/complete` verifies the code, then creates the organization (timezone `Africa/Douala`, currency XAF), its Main Branch (the existing `orgs_default_branch` trigger), the owner (role `owner`, access to all branches) and the onboarding record in **one transaction**, under advisory locks on the key and the phone. Calling it again with the same key (a lost response, a double tap) returns the same organization and signs the owner in for up to 24 hours. Code verification is serialized per registration so concurrent taps cannot burn the single-use code.
4. `resume` and `resend` let the app pick up where it stopped.
5. Registration needs the server. The apps say so plainly; nothing pretends to register offline.

Verification can be switched off only by the server operator (`NNPONBOARDING_VERIFICATION=off`), for self-hosted installs without SMS or email. Outside production, the OTP service returns a development code when no provider is configured, as it already did for sign-in. Registration stays behind the existing `NNPALLOW_PUBLIC_REGISTRATION` switch.

**Phone-only accounts.** `users.email` is required by the schema and many readers. Rather than make it nullable across the codebase, a phone-only person gets `p<digits>@phone-only.invalid` (RFC 2606 reserved domain, which can never receive mail). `isPlaceholderEmail()` in `@nnact/shared` lets screens hide it.

### Invitations (ONB-02)

- Owners create, list, resend and revoke invitations (`/api/invitations`). Each stores the role, the branch access (`all` or specific branch ids), the contact and the **hash** of a random 256-bit token. One pending invitation per contact per organization (partial unique indexes); an expired one makes way for a new one.
- The join link is `<web>/join#token=…`. The token sits in the URL fragment, which browsers do not send to servers or proxies, and the public `preview` and `accept` endpoints take it in a POST body.
- Delivery goes through the communications module (SMS or email). When nothing could be sent, the response says `manual` and returns the link so the owner can share it, for example on WhatsApp. In the sandbox, delivery is `simulated`.
- Accepting creates the person **in the invitation's organization**, read from the server row; the endpoint's strict schema rejects any organization id a client adds. Role and branch memberships come from the invitation; branches deleted since are dropped, never granted. The invitation row is locked `FOR UPDATE`, so it is accepted exactly once.
- Every create, resend, revoke and acceptance is written to `audit_events`.

### Setup progress

`organization_onboarding` holds the checklist (account, business information, services, labour rates, working hours, service areas, payment methods, documents, team, branches, sandbox, import) and whether the owner postponed or completed it. Organizations created before this table existed read as completed.

## Consequences

- A weak connection can no longer leave half a company or create two.
- The old `POST /api/auth/register` stays for compatibility; new clients use the onboarding endpoints.
- Invited staff choose their own password; no temporary passwords are printed.
- Open: whether owners should be able to delegate inviting to branch managers, and whether email verification should also be required when both phone and email are given.
