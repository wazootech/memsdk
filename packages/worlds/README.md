<p align="center">
  <a href="https://docs.wazoo.dev">
    <img src="https://wazoo.dev/assets/wazoo.svg" alt="Wazoo" width="120" />
  </a>
  <br /><br />
  <em>A work-in-progress memsdk adapter for storing agent memory in Wazoo Worlds.</em>
  <br /><br />
  <a href="https://github.com/wazootech/memsdk/tree/main/packages/worlds"><img src="https://img.shields.io/badge/GitHub-black?logo=github" alt="GitHub" /></a>
</p>

# memsdk-worlds

`memsdk-worlds` will implement the `memsdk` Supermemory-compatible memory interface
using Worlds as the backend.

The intent is direct shape compatibility: callers use the Supermemory-style `memsdk`
contract, while Worlds provides RDF import, SPARQL traversal, hybrid search, provenance,
and governed write policy internally.

This package lives in `packages/worlds` of
[`wazootech/memsdk`](https://github.com/wazootech/memsdk). It is private and not
published; it will be published as `@wazootech/memsdk-worlds` once it works
([memsdk#44](https://github.com/wazootech/memsdk/issues/44)).

## Initial scope

- Establish the adapter package boundary.
- Depend on core `@wazootech/memsdk` through the workspace (`workspace:*`).
- Define the Worlds factory options (exported factory name settled: `createSupermemory`;
  options: `worldsClient`, `defaultWorldId`).

The implementation intentionally throws until the first mapping PR lands.

## Usage

```typescript
import { createSupermemory } from "@wazootech/memsdk-worlds"

// worldsClient is a client for the Worlds data plane (see @wazootech/worlds-client).
// The stub throws until the first mapping PR lands.
const memory = createSupermemory({
  worldsClient,
  defaultWorldId: "user_123",
})

// All SupermemoryInterface methods are available:
// Supermemory API v5 contract: every call is scoped to a namespace.
await memory.add("user_123", {
  content: "Dhravya prefers ML over traditional programming.",
})

const profile = await memory.profile("user_123")

const docs = await memory.list("user_123", "documents")

const results = await memory.search("user_123", { query: "ML" })
```
