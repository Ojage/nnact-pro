# NNACT Pro API

Fastify API for the staff console, mobile apps, customer portal, agents and plugins. It is a modular monolith: one deployable, divided into business modules. The decision and its rules are in [ADR 0058](../../docs/adr/0058-modular-monolith.md).

## Run it

```bash
pnpm --filter @nnact/api dev      # watch mode on API_PORT (3001 by default)
pnpm --filter @nnact/api test     # unit and route tests; database tests skip without a migrated DATABASE_URL
pnpm arch:check                   # module boundary rules (also runs in CI)
```

## Where code goes

| You are adding | Put it in |
|---|---|
| A business rule, state machine or calculation with no I/O | `src/modules/<module>/domain/` |
| A use case that loads, changes and saves data | `src/modules/<module>/application/` |
| An HTTP endpoint | `src/modules/<module>/adapters/http/`, registered in that module's `routes.ts` |
| Code that talks to a vendor or the file system (Stripe, MoMo, WhatsApp, SMTP, PDF, storage) | `src/modules/<module>/adapters/<technology>/` |
| Something another module needs from yours | Export it from `src/modules/<module>/index.ts` |
| Auth, tenancy, audit, config, HTTP plumbing, health or maintenance | `src/platform/<area>/` |

A route file stays thin: validate the input, call one use case, map the result. If a second caller needs logic from a route file, move that logic to `application/` or `domain/` first.

## Modules

| Module | Owns |
|---|---|
| `agents` | Agent Office, agent admin and controls, each agent's scoped endpoints |
| `ai` | AI provider settings, runs, usage, the automation engine |
| `communications` | Customer messages, notifications, push, email and SMS |
| `customer-portal` | Customer sign-in, the self-service portal, portal links |
| `customers` | Customer records and their equipment |
| `diagnostics` | Diagnostic workflows, offline packs, outputs and the Repair Brain |
| `dispatch` | Technician ranking for dispatch suggestions |
| `documents` | Estimate and invoice PDFs |
| `estimates` | Estimates, options and approval |
| `finance` | Expenses, bills, advances, petty cash, budgets, finance reports |
| `growth` | Prospecting, campaigns, conversations, deliverability, growth analytics |
| `intake` | The WhatsApp webhook and AI-drafted jobs awaiting review |
| `invoicing` | Invoices, payments, pricing and the Stripe webhook |
| `jobs` | Jobs, appointments, line items, photos, voice notes, comebacks, recurring jobs |
| `marketing` | Content studio, publishing, newsletter, reviews, the public site API |
| `organization` | The organization, branches, users, staff sign-in, settings, walkthrough progress |
| `plugins` | Installed plugins and the plugin API |
| `price-book` | Price book, catalog and quote review |
| `reports` | Operational reports |
| `search` | Global search across modules |
| `service-plans` | Service plans, agreements and service visits |
| `sync` | Offline sync for the field apps |

## Moving files

Never move a source file by hand: relative imports, test mocks and the agents and worker apps all import API files by path. Use the move tool, which rewrites every reference:

```bash
echo '{"apps/api/src/modules/x/old.ts": "apps/api/src/modules/x/domain/new.ts"}' > /tmp/map.json
node scripts/arch/move-files.mjs /tmp/map.json          # dry run
node scripts/arch/move-files.mjs /tmp/map.json --write  # move with git mv and rewrite imports
```

Paths built at runtime from `import.meta.url` (for example in `platform/operations/health.ts` and `modules/agents/adapters/process/supervisor.ts`) are not imports, so the tool cannot see them. Check them after a move.
