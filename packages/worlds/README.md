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
a Worlds data-plane client whose key can read and write data.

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

Each call sends one import, which also indexes the text for search. An empty batch sends
no requests. TriG wraps the Turtle statements in the named graph
`urn:memsdk:container:<namespace>`. Graphs group documents within a world. They do not
enforce access control.

The document subject is `urn:memsdk:doc:<id>`. IDs default to random UUIDs. The adapter
percent-encodes namespace and ID components in IRIs and returns the original IDs in
input order. Adding an ID that the namespace already has replaces that document,
including fields the new version leaves out. If a batch repeats an ID, its last document
is kept. For IDs that you supply, a call also reads hashes of the stored values before
the import, and removes the outdated values after it:

- If a call fails, the old version is still there. The new one can be there too. Add the
  document again to finish.
- Until the last step finishes, a search can return both versions.
- If two calls replace one document at the same time, both new versions can stay. The
  next add keeps only its own.

Content, date and supporting context are string literals. Metadata and group are JSON
literals. The predicates come from the
[shared Wazoo vocabulary](https://schema.wazoo.dev/):

| Field               | Predicate                                    |
| ------------------- | -------------------------------------------- |
| `content`           | `https://schema.org/text`                    |
| `date`              | `http://purl.org/dc/terms/date`              |
| `supportingContext` | `https://schema.wazoo.dev/supportingContext` |
| `metadata`          | `https://schema.wazoo.dev/metadata`          |
| `group`             | `https://schema.wazoo.dev/group`             |

The adapter does not run Supermemory task or dreaming pipelines. Writes return `done`,
and a failed request rejects the call. A world without working embeddings stores the
text for keyword search only, and the call still returns `done`.
