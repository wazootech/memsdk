<p align="center">
  <a href="https://docs.wazoo.dev">
    <img src="https://wazoo.dev/assets/wazoo.svg" alt="Wazoo" width="120" />
  </a>
  <br /><br />
  <em>A portable TypeScript SDK for AI memory with a Supermemory-compatible interface.</em>
  <br /><br />
  <a href="https://github.com/wazootech/memsdk"><img src="https://img.shields.io/badge/GitHub-black?logo=github" alt="GitHub" /></a>
  <a href="https://www.npmjs.com/package/@wazootech/memsdk"><img src="https://img.shields.io/npm/v/%40wazootech%2Fmemsdk" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/@wazootech/memsdk"><img src="https://img.shields.io/npm/dm/%40wazootech%2Fmemsdk" alt="npm downloads" /></a>
  <a href="https://deepwiki.com/wazootech/memsdk"><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki" /></a>
</p>

# memsdk

## The problem

Every AI memory backend ships its own SDK. Switching from Supermemory to Letta to Mem0
means rewriting your app's memory layer from scratch. Common patterns like add, search,
forget, and list documents are the same, but the interface shapes are different. That
coupling is incidental, not architectural.

## The insight

Designing a new universal interface from scratch is tempting but rarely works. Letta's
own `ai-memory-sdk` (a simplified, differently-shaped memory SDK) went stale in 8
months. This validates that inventing novel interface shapes is the wrong approach.

Instead, freeze one that's already proven. Supermemory's API surface is the most
complete memory-domain interface available. It covers namespaced documents CRUD, hybrid
search, typed filters, memory lifecycle, and profiles. It is backed by an OpenAPI spec
(API v5) and a generated TypeScript SDK. It's the closest thing to a publishable spec
for what a memory backend should look like.

## What memsdk does

`memsdk` extracts Supermemory's public API surface into a backend-agnostic TypeScript
contract:

- **`MemsdkInterface`**: a type-level contract for memory backends (~580 lines)
- **Zod schemas**: runtime request validation (~260 lines)
- **Zero runtime deps** beyond `zod`

Write app code against this interface, then swap backends by swapping the adapter.

The contract follows Supermemory API v5: every content operation is scoped to a
**namespace** (formerly a container tag), passed as the first positional argument, then
any other URL values, then one options object.

```ts
import type { MemsdkInterface } from "@wazootech/memsdk"

async function buildApp(client: MemsdkInterface) {
  // works against any backend that implements the contract
  const doc = await client.add("user_alex", { content: "...", dreaming: "instant" })
  const { results } = await client.search("user_alex", {
    query: "...",
    searchMode: "hybrid",
    filter: { field: "source", operator: "eq", value: "chat" },
  })
  const profile = await client.profileMarkdown("user_alex")
  await client.documents.delete("user_alex", { ids: [doc.id] })
}
```

## Installation

memsdk is published on npm as `@wazootech/memsdk`:

```sh
npm install @wazootech/memsdk
pnpm add @wazootech/memsdk
yarn add @wazootech/memsdk
bun add @wazootech/memsdk
deno add npm:@wazootech/memsdk
```

The package ships the compiled ESM entrypoint and TypeScript declarations from `dist`.

### CDN (browser / no build step)

[esm.sh](https://esm.sh) serves memsdk from npm as a browser ES module. Use the
`supermemoryCompatibility` runtime export to inspect the upstream SDK version. The SDK
interface itself is available through `import type` in TypeScript.

Use a direct import in a browser module script:

```js
import { supermemoryCompatibility } from "https://esm.sh/@wazootech/memsdk"

console.log(supermemoryCompatibility.sdkPackage)
```

An import map lets you use the package name in HTML:

```html
<script type="importmap">
  {
    "imports": {
      "@wazootech/memsdk": "https://esm.sh/@wazootech/memsdk"
    }
  }
</script>
<script type="module">
  import { supermemoryCompatibility } from "@wazootech/memsdk"

  console.log(supermemoryCompatibility.sdkPackage)
</script>
```

### Runtime support

`memsdk` is plain ESM compiled with `tsc`, `zod` is the only runtime dependency, and the
package declares no `engines` constraint. Runtime support therefore comes down to how
the package is resolved, not to runtime-specific code:

| Runtime       | Status                    | Resolution path                                            |
| ------------- | ------------------------- | ---------------------------------------------------------- |
| Node.js       | Supported                 | Any npm-compatible package manager (`npm`, `pnpm`, `yarn`) |
| Bun           | Supported                 | `bun add @wazootech/memsdk`                                |
| Vite/browser  | Supported through bundler | Package dependency, then import normally from app code     |
| Edge runtimes | Supported through bundler | Package dependency, bundled by the platform deployer       |
| Deno          | Supported                 | `deno add npm:@wazootech/memsdk`                           |
| Browser/CDN   | Supported via esm.sh      | Direct ES module import or HTML import map                 |

## It works

- **Type-level compatibility** is verified at compile time against the official
  `supermemory@5.1.3` npm package, in both directions: every request and response type
  matches the SDK's key-for-key, and the official client is itself assignable to
  `MemsdkInterface`.
- [**memsdk-e2e**](https://github.com/wazootech/memsdk-e2e): 11 conformance scenarios
  run identically against Supermemory local and Letta Docker. On the v5 contract, Letta
  passes 11/11; Supermemory local passes 11/11 with `supermemory-server` 0.0.9+, but its
  memory-extraction scenarios are vacuous (see `COMPATIBILITY.md`).
- [**memsdk-letta**](packages/letta): a Letta adapter that implements `MemsdkInterface`
  via `@letta-ai/letta-client`, verified live against the v5 contract.

## Packages

This repository is a Bun workspace. The core package stays at the root; the adapters
live under `packages/` and depend on core through `workspace:`.

| Package                    | Path                                 | Status                                   |
| -------------------------- | ------------------------------------ | ---------------------------------------- |
| `@wazootech/memsdk`        | [`/`](.)                             | Published on npm                         |
| `@wazootech/memsdk-letta`  | [`packages/letta`](packages/letta)   | Published on npm                         |
| `@wazootech/memsdk-worlds` | [`packages/worlds`](packages/worlds) | Private adapter for add and batch writes |

Core stays contract-only: zod is its only runtime dependency, and adapter dependencies
such as `@letta-ai/letta-client` stay in the adapter's own `package.json`. To write an
adapter, follow [`ADAPTERS.md`](ADAPTERS.md).

## Current scope

- SDK-shaped `MemsdkInterface` for the v5 memory-domain surface only.
- Vendored TypeScript types aligned with `supermemory@5.1.3` declarations.
- Awaitable `APIPromise<T>` compatibility for normal `await client...` usage, with
  optional `withRawResponse()`.
- Per-call `RequestOptions` (`timeoutInSeconds`, `maxRetries`, `abortSignal`, `headers`,
  ...) matching the SDK.
- Runtime-portable library types for npm-compatible consumers across Node.js, Bun,
  Vite/browser bundles, and edge runtimes.

### Included surface

- `client.add(namespace, ...)`
- `client.search(namespace, ...)`
- `client.profile(namespace, ...)` and `client.profileMarkdown(namespace, ...)`
- `client.list(namespace, "documents" | "chunks" | "memories", ...)`
- `client.documents.{get,update,delete,batchAdd,uploadFile}`
- `client.memories.{get,forget,forgetMatching}`

Optional interfaces that adapters may implement, not required by `MemsdkInterface`:
`SupermemoryDocumentFilesInterface` (`replaceWithFile`/`updateFile`),
`SupermemoryProfilesInterface` (buckets), and `SupermemoryNamespacesInterface`.

### Excluded

Connectors, organization settings, raw HTTP helpers, constructor/auth compatibility,
error classes, and hosted HTTP replacement.

### Migrating an adapter from the v4 contract

See the v4 → v5 tables in `COMPATIBILITY.md`.

## Validation

Requires [Bun](https://bun.sh) (version pinned in `package.json` via `packageManager`).

Run:

```sh
bun install
bun run format:check && bun run lint
bun run typecheck && bun run test
bun run build && bun run typecheck:packages && bun run test:packages
```

`format:check` and `lint` cover the whole repository; `typecheck`, `test` and `build`
cover core; the `:packages` scripts run the same step in each adapter.

This repo's test suite checks two things:

- **Type-level compatibility** (`supermemory-sdk-compat.test-d.ts`): every `memsdk`
  request and response type is mutually assignable with, and has the same keys at every
  depth as, the corresponding type from the official `supermemory` npm package. This
  catches SDK API drift at compile time.
- **Synthetic schema sanity** (`supermemory-compat.test.ts`): hand-written fixtures (not
  server-recorded) validate Zod schema parsing and the interface's mockability.

A weekly scheduled CI job (also runnable via `workflow_dispatch`) checks for upstream
drift: `bun run drift:sdk` typechecks the contract against `supermemory@latest`, and
`bun run drift:openapi` compares the live v5 OpenAPI operation list against
`test/fixtures/openapi-v5.operations.txt`.

The test suite does **not** observe a running Supermemory server. End-to-end behavioral
conformance lives in the separate
[`memsdk-e2e`](https://github.com/wazootech/memsdk-e2e) repo.

## Attribution

Supermemory is not affiliated with or endorsing this project unless stated otherwise.
Public Supermemory API and SDK references are used for interoperability, attribution,
and conformance purposes.

See `COMPATIBILITY.md` and `NOTICE` for pinned references and compatibility scope.
