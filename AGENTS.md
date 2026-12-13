# Agent guidelines

This file overrides the workspace root AGENTS.md for repo-specific guidance.

## What this repo is

This repository contains the core MemSDK package at the root (`src/`) and, as a Bun
workspace, its adapters under `packages/` (`packages/letta`, `packages/worlds`). Each
package keeps its own `package.json`, name and version; read a package's own `AGENTS.md`
before working inside it.

- Core stays contract-only: zod is its only runtime dependency. Adapter dependencies
  stay in the adapter's `package.json`, and adapters depend on core via `workspace:*`.
- One `bun.lock` at the root. Do not add per-package lockfiles.
- `publish.yml` publishes only core and ignores pushes that touch only `packages/`. The
  adapters are `"private": true` until each gets its own npm trusted publisher.

## How to work here

- Use `package.json` scripts as the source of truth for build, test, typecheck, and
  formatting commands.
- Run `npm run typecheck` and `npm test` for code changes when practical.
- Run `npm run build` before release-facing changes.
- Keep package exports and README examples aligned with implementation changes.

## Code health

Family-wide rules live in the
[wazootech workspace constitution](https://github.com/wazootech/workspace/blob/main/AGENTS.md#code-health-standards);
this repo's specifics:

- Before pushing, run `bun run format:check`, `bun run lint`, `bun run typecheck`,
  `bun run test`, `bun run build`, `bun run typecheck:packages`, and
  `bun run test:packages`; CI runs the same checks. At the root use `bun run test`, not
  bare `bun test`: the script scopes core's tests to `./test`. Lint is Oxlint
  (`.oxlintrc.json`) with `--deny-warnings`.
- `typescript/no-explicit-any` is an error; use real types or `unknown`.
- Workflow actions are pinned to full commit SHAs with a version comment; Bun is pinned
  through `packageManager`; installs are frozen (`bun install --frozen-lockfile`).
- `secret-scan.yml` runs gitleaks on every pull request and push to `main`.
  `code-health.yml` only warns and is listed in `.prettierignore` to stay identical to
  the org template. `CODEOWNERS` routes review to `@EthanThatOneKid`.
