# NNACT Pro: offline-first architecture, onboarding and tenancy

> Product brief from the owner, 2026-11-29. The architecture it builds on is in [../architecture/offline-first-architecture.md](../architecture/offline-first-architecture.md).

## 1. Mission

Continue the development of NNACT Pro as a production-grade, offline-first, multi-tenant field-service and technical operations platform for repair, refrigeration, HVAC, electrical, solar and other technical service businesses across Cameroon and Africa.

Work within the existing architecture, conventions, packages, domain models, services and implementation patterns. Advance the actual product: do not create a parallel implementation, duplicate existing functionality or add unnecessary architectural complexity.

Focus:

1. A reliable, genuinely offline-first application architecture.
2. Company registration and onboarding.
3. Multi-branch tenancy and organizational access control.
4. Persistent sandbox and demo environments.
5. Consistent operation across web, desktop and both mobile applications.
6. Reliable synchronization and data isolation between environments.

Implement these as interconnected parts of one product. Do not start with an audit report; understand the implementation as you work, preserve working functionality, and make real progress.

## 2. Product surfaces

- **A. Staff web console** (Next.js): owners, branch managers, dispatchers, secretaries, field technicians.
- **B. Technician app** (`apps/mobile`): assigned jobs, scheduling, job execution, diagnostics, Repair Brain, photos and voice notes, parts and expenses, notifications, offline operations, synchronization.
- **C. Customer app** (`apps/customer-mobile`): service discovery, booking, customer accounts, job activity, service requests, customer communications.
- **D. Customer web** (`apps/customer`): registration and sign-in, booking, public job tracking, signed portals, estimates, invoices, balances, checkout, receipts, service history.
- **E. Desktop experience:** an installable computer experience that keeps working during internet interruptions. Reuse the web application and offline infrastructure instead of a separate desktop implementation of business logic. Keep domain logic independent of the presentation shell.

Every surface respects the same organizational tenancy, branch permissions and environment boundaries.

## 3. Offline-first architecture (highest priority)

Offline capability is a foundational property, not a set of page-level workarounds.

### 3.1 Core requirements

- Initial data download while connected; local persistence of authorized data.
- Reading previously synchronized data offline.
- Creating, updating, and deleting or archiving records offline where permitted.
- A mutation queue, with automatic sync on reconnect and manual sync.
- Retry with exponential backoff and jitter.
- Conflict detection and resolution; sync status visibility.
- Protection against duplicate submissions.
- Recovery from interrupted sync; persistence across restarts.
- Safe handling of authentication expiry; storage limits and cleanup policies.

A user must never lose completed work because the network drops or the app closes.

### 3.2 Local-first data architecture

Build on the existing offline implementation rather than introducing a competing storage mechanism.

- **Local database:** durable, indexed, transactional writes, schema versioning and migrations, scoping by organization, branch and environment, retention and cleanup.
- **Sync engine:**
  - an outbound mutation queue and inbound sync;
  - incremental sync via cursors;
  - idempotency keys, retry policies and conflict detection;
  - dead-letter handling for permanently failing operations;
  - resumable sync and sync observability.
- **Connectivity manager:** online/offline detection, recovery, network-quality awareness where possible, background sync where supported, clear status.
- **Offline repository layer:** modules use domain repositories, never network availability directly. The local database is the immediate source for reads and writes, and the sync engine keeps it consistent with the server. Never silently discard local changes the server rejects.

### 3.3 Conflict resolution

Define an explicit strategy per domain. Example conflicts:
- A technician edits a job offline while a dispatcher reschedules it.
- Two technicians update the same job.
- An invoice is edited while a payment is being recorded.
- A customer record changes on another device.
- A manager reassigns work while the technician is offline.

No blind last-write-wins for financial, scheduling, authorization or other sensitive records. When automatic resolution is unsafe:
- preserve both versions;
- identify the conflicting fields;
- show the conflict to an authorized user and require an explicit resolution;
- keep an audit trail.

Financial records, payments, invoices and sensitive administrative operations get server-side validation.

### 3.4 Offline capabilities by module

- **Field operations:**
  - view downloaded jobs, customers and equipment;
  - update permitted job statuses;
  - record diagnostics, photos, voice notes, checklists, parts purchases, expenses and completion details;
  - queue everything for sync.
- **Scheduling:** cached appointments and the last synced schedule; permitted offline changes; conflict detection at sync.
- **Customers and equipment:** access downloaded records; make permitted updates; sync safely.
- **Finance:**
  - view authorized cached estimates and invoices;
  - record permitted cash payments and queue financial operations safely;
  - prevent duplicate payment records;
  - distinguish locally recorded transactions from server-confirmed ones.

  An offline transaction is never shown as a confirmed online payment.
- **Diagnostics and Repair Brain:** cache procedures, faults, symptoms and test points; record sessions offline; sync them later.

### 3.5 Installable experience

The desktop experience retains authenticated context securely, persists authorized data locally, works offline, shows sync status, resumes interrupted sync, respects sandbox and production boundaries, and always shows the active environment.

The browser console should offer an installable PWA where supported. A PWA and a native desktop app do not have identical capabilities, so keep business logic and sync contracts independent of the shell.

## 4. Onboarding and tenancy

### ONB-01: Company registration (P0)

As an owner, I want to create my company account with a first Main Branch so that I can start without a sales call.

Flow:
1. Open registration and choose Create Business Account.
2. Enter the business name, owner's full name, phone number, email where available, and a password or supported credentials.
3. Verify the required contact information and enter initial business information.
4. The system creates the organization and, automatically, its first branch (named Main Branch by default).
5. The owner becomes the primary administrator and gets access to the staff console.
6. The owner completes or postpones further configuration.

Requirements:
- Organization and branch creation is transactional, and the first branch belongs to the new organization.
- The owner gets the correct role.
- Organization and branch IDs are immutable, and tenant isolation is enforced server-side.
- Onboarding is resumable, and repeated submissions never create duplicate organizations.
- Weak or intermittent connectivity never leaves an incomplete account.
- Account creation needs a server connection; say so clearly rather than pretending it succeeded offline.
- After registration, the owner can download operational data for offline use.

### ONB-02: Staff invitations (P0)

As an owner, I want to invite staff by phone or email and assign a role so that each person only sees what they need.

- Phone and email invitations with role assignment.
- Expiry, acceptance, revocation and resending; account activation.
- Branch access assignment, enforced on the server.
- Invitations are bound to the organization: knowing an organization's ID never grants access.

### ONB-03: Branch management (P1)

As an owner, I want to add branches and give each user access to all or specific branches so that I can grow without mixing data.

Hierarchy: Organization → Main Branch, Branch 2 … Branch N.

- **Each branch has:**
  - a name, a code, an address and location, and contacts;
  - an operational status and assigned staff;
  - branch-level configuration where appropriate, its own records and branch-level reporting.
- **Access:**
  - organization-wide or selected-branch access;
  - role-based permissions and branch manager responsibilities;
  - cross-branch reporting for authorized users.

  Enforce it on the server: a user with Branch A access must not reach Branch B records through hand-built API requests.
- **Creation:** Organization Settings → Branch Management → create, enter details, assign a manager and existing employees, configure, activate. A new branch never duplicates the organization's financial identity or creates an unrelated tenant.

### ONB-04: Guided business setup (P1)

Guided configuration of services, labour rates, working hours, service areas, payment methods, business information, and invoice and estimate settings. Progress can be saved and resumed.

### ONB-05: Spreadsheet import (P1)

Import customers, equipment where supported, historical jobs and other relevant records, with mapping, validation, duplicate detection and an import summary.

### ONB-06: Sample-data mode (P1)

Practice with realistic sample data without touching real records. This integrates with the persistent sandbox below.

## 5. Persistent sandbox

The sandbox is a permanent product capability, not a temporary trial feature.

### 5.1 Separate environments

Each organization has logically isolated environments:
- **Production:** real customers, jobs, invoices, payments, financial records and activity.
- **Sandbox:** simulated customers, sample jobs, test estimates and invoices, simulated payments, sample equipment, test employees or accounts, training and experimentation.

The two environments never share mutable business records. Use explicit environment context in the data model and the API authorization layer. Sandbox records never appear in production reports, invoices, customer portals or financial statements.

### 5.2 Persistence

The sandbox outlives any 30-day trial. Owners can:
- enable or disable sandbox access;
- choose which staff can use it;
- reset it and restore sample data;
- invite staff to training;
- review sandbox activity.

Resetting the sandbox never affects production.

### 5.3 Individual environment selection

Not a company-wide switch, which would interrupt operations:
1. The owner enables sandbox availability.
2. Authorized staff each choose their own environment independently.
3. The selection persists per person, across surfaces where practical.
4. The current environment is always unmistakable.

For example, Dispatcher A and Technician B work in production while the Owner and Secretary C work in the sandbox, all at once. Production work is never silently redirected into the sandbox.

### 5.4 Cross-platform consistency

The sandbox works across the staff web console, desktop, the technician app, the customer app and the customer web portal. Every surface shows the active environment. Sandbox customer accounts and test portal links never expose production customer data.

### 5.5 External side-effect protection

The sandbox never sends real customer messages or invoices, collects real payments, charges mobile money, triggers production webhooks, sends marketing campaigns or performs external business operations. Use simulated integrations, test credentials or disabled actions, and mark all sandbox financial operations as simulated.

### 5.6 Trial versus sandbox

- **Free trial:** a commercial entitlement with a duration (for example 30 days) and configurable user limits.
- **Sandbox:** persistent and independent of the trial, subject to subscription entitlements.

Sandbox data is never deleted when a trial expires.

## 6. The two mobile applications

- **Technician app** (`apps/mobile`):
  - sign-in, organization and branch context, and production/sandbox selection where authorized;
  - an offline database and downloaded assignments;
  - offline job execution, diagnostics and Repair Brain, photos and voice notes, expenses and receipts, notifications;
  - sync, conflict handling and clear environment indicators.

  Sandbox work never uploads into production.
- **Customer app** (`apps/customer-mobile`):
  - customer sign-in, booking, service requests, accounts and job activity;
  - environment-aware API access, appropriate offline caching and safe pending requests.

  Production customer accounts never receive sandbox data. For sandbox testing, staff use designated test accounts and simulated bookings.
- **Distribution:** NNACT Pro apps are centrally distributed with clear product identities. Business identity appears inside the app through organization branding. Per-business store apps and full white-label are a separate future capability.

## 7. Security and tenancy guarantees (non-negotiable)

- **Isolation:** organization-level isolation, branch-level authorization, environment-level isolation and server-side role enforcement.
- **Data and sessions:** secure local persistence, secure authentication and token refresh, and device and session management where supported.
- **Integrity:** audit logs for sensitive actions, invitation authorization, idempotent operations, safe sync and protection against cross-tenant references.

The effective access boundary is: organization + environment + branch permissions + user permissions. Never trust organization, branch, environment or role values sent by a client without server-side authorization. Offline access exposes only previously authorized, locally persisted data. On logout, revocation or device removal, apply local-data protection and cleanup. Never log passwords, tokens, private customer contact details or payment secrets.

## 8. User experience and reliability

Every relevant screen has:
- loading, empty, error, offline and sync states;
- retry actions and clear validation messages;
- responsive layouts;
- English and French, FCFA formatting and Cameroon time-zone handling.

The UI distinguishes: saved locally, waiting to sync, syncing, synced, sync failed, and conflict needing attention. Users never have to guess whether their work was saved. Keep the visual language consistent across web, desktop and mobile, with no unrelated redesigns.

## 9. Implementation order

1. **Foundation:** shared offline architecture, local persistence, sync engine, environment-aware boundaries, organization and branch context, auth integration.
2. **ONB-01 and ONB-02:** registration, automatic Main Branch, owner provisioning, invitations, roles, resumable onboarding.
3. **ONB-03:** branch creation and management, user-to-branch assignment, branch-level authorization, organization-wide access.
4. **Persistent sandbox:** provisioning, isolation, permissions, individual selection, reset and sample data, cross-platform awareness, side-effect protection.
5. **Mobile and desktop:** technician offline workflows, customer-app isolation, installable desktop/PWA, cross-device sync, offline recovery.
6. **ONB-04, ONB-05 and ONB-06:** guided setup, spreadsheet import, sample-data training.

Reuse and extend existing capabilities; this order is not permission to build duplicate infrastructure.

## 10. Testing and acceptance

- **Onboarding:**
  - an owner can register;
  - the organization and its Main Branch are created, and the owner has the right permissions;
  - staff can be invited and activated;
  - duplicate submissions do not duplicate organizations.
- **Branches:** owners create branches and assign staff to specific branches; unauthorized users cannot reach other branches; organization-wide access works.
- **Offline-first:**
  - authorized data downloads;
  - restarts lose nothing, and photos and voice notes survive restarts;
  - jobs update offline, and mutations sync on reconnect;
  - interrupted sync resumes safely, and duplicates are prevented;
  - conflicts are detected and handled;
  - offline work remains until synced or explicitly resolved.
- **Sandbox:**
  - it can be enabled independently, and staff choose their environment independently;
  - production users are not interrupted;
  - no record crosses between sandbox and production in either direction;
  - resets do not affect production, and external side effects are blocked or simulated;
  - it is consistent across all surfaces.
- **Mobile and desktop:** technician workflows work offline; customer data stays isolated; the environment is visible; sync survives restarts; the installable desktop follows the same rules.
- **Automated tests:** unit, domain, API integration, database isolation, sync, conflict resolution, security and authorization, UI smoke and end-to-end tests for critical workflows. Test with multiple organizations, branches and users, and with simultaneous production and sandbox activity.

## 11. Engineering expectations

- **Structure:** preserve the pnpm workspace and package boundaries; keep domain logic independent of presentation.
- **Code quality:**
  - strict TypeScript and no `any`;
  - no needless abstractions, and no duplicate implementations;
  - reusable services and repositories;
  - observable and maintainable code.
- **Contracts and migrations:** keep migration discipline, explicit API contracts and backward compatibility where possible; do not break working modules.
- **Offline specifics:**
  - offline behaviour does not depend on one frontend framework;
  - local storage is never a substitute for a transactional offline database;
  - no optimistic financial confirmations;
  - tenant isolation is never weakened for sync convenience.

## 12. Deliverables and reporting

Deliver:
- offline-first infrastructure, and shared sync services and contracts;
- onboarding workflows, multi-branch authorization and the persistent sandbox;
- environment-aware web and mobile apps, and desktop/PWA integration;
- migrations and API changes, automated tests, and technical documentation kept in step with the code.

At milestones, report:
- what is implemented and which user stories are satisfied;
- which modules were extended;
- database and API changes;
- tests run and their results;
- remaining gaps and decisions needing attention.

A story is not complete because its screen exists. Its business logic, authorization, persistence, sync and tests must work.

## Final principle

A company registers itself, gets its first branch, invites employees, installs the app, trains staff in a persistent sandbox, starts real operations and keeps working on unreliable internet. Owners run several branches without mixing records. Technicians finish repairs with no connection and trust that the work will sync. Secretaries invoice and record transactions without losing information. Customers deal with the business through the app or the web portal. Organizations, branches, users, production and sandbox stay strictly separated throughout.

The goal is not that NNACT Pro works when the internet is available. The goal is that a business can run on it.
