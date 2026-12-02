# NNACT Pro architecture

NNACT Pro is a pnpm monorepo. Apps are deployables; packages are shared code with no runtime of their own.

```
apps/
  web/              Next.js staff console (pro.nnact.com)
  customer/         Next.js customer site and portal
  mobile/           Expo technician app (offline-first)
  customer-mobile/  Expo customer app
  api/              Fastify API: the only service that writes business data
  worker/           Background jobs (publishing, schedules, notifications)
  agents/           AI agent workers; act only through the API with scoped tokens
packages/
  db/               Drizzle schema, migrations, database client
  shared/           Contracts shared by apps: DTOs, Zod schemas, enums, pure helpers
  agent-kit/        Agent runtime: leases, kill switch, cost guard, structured logs
  plugin-sdk/       Stable contract for third-party plugins
  mobile-ui/        Shared React Native components
```

## How the pieces talk

- The web console, mobile apps and customer apps call the **API** over HTTP. They never touch the database.
- The **API** owns all writes. It is a modular monolith: see [ADR 0058](docs/adr/0058-modular-monolith.md) and [apps/api/README.md](apps/api/README.md) for its modules, layers and the rules CI enforces.
- **Agents** run as a separate process. They find work in the database but change data only by calling the API as a permission-scoped actor, so every agent action passes the same authorization and validation as a person's.
- The **worker** runs scheduled and queued jobs. It may import API module code through each module's public `index.ts`.
- Live updates (Agent Office, notifications) use server-sent events over a cursor-based event table, with polling as the fallback.

## Rules that hold everywhere

- Authorization and organization or branch scoping are enforced on the server for every request, never only in a client.
- External input (HTTP bodies, webhooks, agent tool arguments) is validated with a schema at the boundary.
- AI output is a draft. It reaches a customer or a financial record only after a person approves it.

## Decisions

Architecture Decision Records live in [docs/adr/](docs/adr/). Write one for any decision that is expensive to reverse.
