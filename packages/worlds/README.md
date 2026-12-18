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

This private workspace adapter implements `add` and `documents.batchAdd`. Other methods
reject until their mappings are implemented. The adapter requires an existing world and
a Worlds data-plane client with write access.

## Usage

```typescript
import { createClient } from "@wazootech/worlds-client"
import { createSupermemory } from "@wazootech/memsdk-worlds"

const memory = createSupermemory({
  worldsClient: createClient({
    baseUrl: "https://data.wazoo.dev",
    auth: process.env.WORLDS_DATA_PLANE_TOKEN,
  }),
  defaultWorldId: process.env.WORLD_ID!,
})

await memory.add("user_123", { id: "one", content: "I like cycling." })
await memory.documents.batchAdd("user_123", {
  documents: [{ content: "I ride on Sundays." }, { content: "I prefer trails." }],
})
```

## Storage

Each call sends one merge import followed by one reindex of the configured world. An
empty batch sends no requests. TriG wraps the Turtle statements in the named graph
`urn:memsdk:container:<namespace>`. Graphs group documents within a world. They do not
enforce access control.

The document subject is `urn:memsdk:doc:<id>`. IDs default to random UUIDs. The adapter
percent-encodes namespace and ID components in IRIs and returns the original IDs in
input order. Reusing an ID can add values to an existing subject. Use distinct IDs for
distinct documents.

Content, date and supporting context are string literals. Metadata and group are JSON
literals. The adapter does not run Supermemory task or dreaming pipelines. A completed
reindex returns `done`. A partial reindex returns `indexing` and requires further
reindex calls through Worlds. Import and reindex failures reject the call, including
vector sync errors. A failed reindex does not roll back imported data.
