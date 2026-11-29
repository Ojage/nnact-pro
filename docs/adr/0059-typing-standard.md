# ADR 0059: Typing standard: no any, declarations in types files

- **Status:** Accepted
- **Date:** 2026-11-29

## Context

Type declarations were mixed into logic files across all apps and packages (1,339 declarations in 404 files), and 26 uses of `any` hid real defects. One example: an offline sync delete that hit a version conflict read `.rows` from a postgres-js result, which is an array, so it crashed instead of reporting the conflict.

## Decision

Two rules, checked in CI by `pnpm arch:check` (`scripts/arch/check-types.mjs`):

1. **No `any`, anywhere, including tests.** Use `unknown` at boundaries and narrow it with a schema or a type guard, or write the real type. Test doubles keep their inferred shapes and enter typed code through one documented `as unknown as T` cast.
2. **No type or interface declarations in logic files.** A file with runtime code declares no `type` or `interface`. Declarations live in a sibling file named after it:

   ```
   estimate-approval.ts          logic
   estimate-approval.types.ts    its types
   AccountScreen.tsx             component
   AccountScreen.types.ts        its props and state types
   ```

   A `.types.ts` file contains only declarations, `import type`, and exports. The logic file imports what it needs with `import type` and re-exports the types it publishes, so importers can keep importing from the logic file. A logic file named `types.ts` uses `local.types.ts`.

   Exempt: test files, `.d.ts` files, and module augmentation (`declare module "x" { interface Y {} }`), which TypeScript only supports inside a module.

`type` and `interface` are both allowed. Choose `interface` for object shapes that other code extends or implements, and `type` for unions, intersections, mapped and derived types.

This follows the convention used in Meta's codebases such as React Native, where shared types live in dedicated `…Types` files next to the code that uses them, adapted to this repository's file naming.

## Consequences

- Types are found in one predictable place, and logic files read as behaviour.
- A types file may need a runtime value for `typeof` (for example a `TABS` constant). That value is exported from its module, or, for Next.js `page.tsx` files, which may only export framework names, moved into its own small module (`tabs.ts`).
- Shared database types (`Database`, `Transaction`, `Queryable`) now come from `@nnact/db` instead of being re-derived per file.
