# ADR 0058: The API is a modular monolith with layered modules

- **Status:** Accepted
- **Date:** 2026-11-29

## Context

`apps/api/src` had grown into a flat folder: about 50 helper files at the top level, 80 route files in `routes/`, and feature folders (`growth/`, `ai/`, `agent-office/`, ...) with no shared shape. Nothing said which file belonged to which business area or who could call whom. Business rules lived inside route files (estimate approval, comeback intake) and were sometimes copied rather than shared. An earlier partial move left one-line re-export shims, so most files had two import paths.

We are a small team with a fast-changing domain. Microservices would add deployment, observability and data-consistency work we do not need. The agents and worker processes are already separate deployables for operational reasons, and that is enough.

## Decision

The API stays one deployable, divided into business modules with explicit boundaries.

```
apps/api/src/
  server.ts            # entry point: hooks, platform routes, mounts all modules
  platform/            # cross-cutting infrastructure every module may use
  modules/
    index.ts           # registerModules(): mounts every module's routes
    <module>/
      index.ts         # the module's public API (no HTTP)
      routes.ts        # the module's Fastify plugin
      domain/          # pure rules, types, state machines
      application/     # use cases that orchestrate domain + storage
      ports/           # interfaces the module needs from the outside (optional)
      adapters/
        http/          # Fastify routes: validate, call a use case, map the result
        db/ pdf/ email/ sms/ whatsapp/ storage/ ...   # technology adapters
```

Rules, enforced in CI by `pnpm arch:check` (`scripts/arch/check-boundaries.mjs`):

1. **`platform/` never imports `modules/`.** Platform is below every module.
2. **A module imports another module only through its `index.ts`.** Internals are private. Tests may import internals.
3. **`domain/` is pure.** No database, Fastify, SDK or Node I/O imports, and nothing from `application/` or `adapters/`.
4. **`application/` never imports `adapters/http/`.** Use cases do not depend on routes.

The check keeps a baseline of known violations (empty today). New violations fail CI, and so does a baseline entry that has been fixed, so the baseline can only shrink.

Each module's `index.ts` lists exactly what other modules may use. It does not import routes, so the agents and worker apps can use a module's API without loading its HTTP layer. Routes are registered through `routes.ts`, and `modules/index.ts` mounts every module once under `/api/v1` and once under the legacy `/api`.

## Consequences

- A new file has one obvious home, and a reviewer can see from a path which layer and module it belongs to.
- Cross-module dependencies are visible in each `index.ts` and can be reviewed as API changes.
- A module can later be extracted into its own service by moving its folder and replacing in-process calls with a client, without touching other modules' internals.
- This first stage moved files and imports without changing behaviour: the full route table (2,119 method and path pairs) is identical before and after. Many `application/` files still query the database directly instead of going through a port. Introducing ports is stage 2, done module by module when a module is next changed.
- `modules/ai/` predates this layout and keeps its flat, already ports-and-adapters files (`domain.ts`, `ports.ts`, `adapters.ts`, ...) until it is next reworked.

## Tools

- `node scripts/arch/move-files.mjs <map.json> [--write]` moves files and rewrites every relative import, including test mocks and the agents and worker apps. It prints a dry run without `--write`.
- `pnpm arch:check` checks the boundary rules.
