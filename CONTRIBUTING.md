# Contributing to NNACT Pro

Thank you for helping build a dependable, self-hostable field-service platform.

## Before opening a change

1. Search existing issues and pull requests.
2. Use an issue for behavior changes, migrations, public APIs, or security-sensitive design.
3. Never include customer data, credentials, signing keys, sponsor contracts, private operational records, or production logs.
4. Report vulnerabilities through GitHub private vulnerability reporting as described in `SECURITY.md`.

## Development checks

Use Node 22 and the package manager version declared in `package.json`.

```bash
pnpm install:verified
pnpm release:safety
pnpm --filter @nnact/api build
pnpm --filter @nnact/api test
pnpm --filter @nnact/web test:unit
pnpm --filter @nnact/web build
pnpm --filter @nnact/mobile typecheck
```

`pnpm release:safety` includes `pnpm arch:check`, which enforces two standards:

- **API module boundaries** ([ADR 0058](docs/adr/0058-modular-monolith.md)). See [apps/api/README.md](apps/api/README.md) for where code goes.
- **Typing** ([ADR 0059](docs/adr/0059-typing-standard.md)). Never use `any`. Declare types and interfaces in a sibling `<name>.types.ts` file, never in a file with runtime code.

Changes affecting user workflows should include the smallest useful automated test. Database changes must be additive migrations that preserve upgrades from released versions; never rewrite published migration history.

## Pull requests

- Keep changes focused and explain the user-visible outcome.
- Document migrations, configuration changes, security impact, and rollback steps.
- Update public documentation when behavior changes.
- Do not add telemetry, tracking, ad-network code, phone-home licensing, or restrictions on core field-service functionality.
- Confirm that official sponsorship and token operations remain outside this public repository.

Contributions are accepted under the repository's AGPL-3.0-only license.

