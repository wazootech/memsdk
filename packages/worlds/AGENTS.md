# Agent guidelines

## What this package is

This package (`packages/worlds` in `wazootech/memsdk`) contains the MemSDK Worlds
integration package.

## How to work here

- Keep Worlds-specific adapter behavior separate from core MemSDK behavior.
- Use this package's `package.json` scripts for build, test, and typecheck.
- Document graph, search, or persistence assumptions in README examples.

## Code health

Family-wide rules live in the
[wazootech workspace constitution](https://github.com/wazootech/workspace/blob/main/AGENTS.md#code-health-standards);
repository-wide specifics (Oxlint, Prettier, CI, secret scan, code-health) are in the
[root `AGENTS.md`](../../AGENTS.md). This package's specifics:

- From this directory, run `bun run typecheck`, `bun run build`, and `bun test`. From
  the root, `bun run format:check` and `bun run lint` cover this package too.
- Tests use `bun:test`. Core resolves to the workspace copy via `workspace:*`; run
  `bun run build` at the root first when core's types change.
- The package is `"private": true` until it gets its own npm trusted publisher.
