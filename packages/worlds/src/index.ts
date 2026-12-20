import type { DocumentBatchAddParams, MemsdkInterface } from "@wazootech/memsdk"
import { importWorld, sparqlWorld, type Client } from "@wazootech/worlds-client"
import { findOutdatedValues, removeValues, type RunSparql } from "./outdated-values.js"
import { serializeMemories } from "./serialize-memories.js"

/** WorldsMemoryClientOptions selects the data-plane client and destination world. */
export interface WorldsMemoryClientOptions {
  worldsClient: Client
  defaultWorldId: string
}

function unsupported(): Promise<never> {
  return Promise.reject(new Error("This operation is not implemented by memsdk-worlds"))
}

/** createSupermemory writes memories into one named graph per namespace. */
export function createSupermemory({
  worldsClient: client,
  defaultWorldId: worldId,
}: WorldsMemoryClientOptions): MemsdkInterface {
  async function write(
    namespace: string,
    documents: DocumentBatchAddParams["documents"],
    signal?: AbortSignal,
  ) {
    if (!documents.length) return []
    const memories = serializeMemories(namespace, documents)
    const options = {
      client,
      path: { worldId },
      throwOnError: true as const,
      responseStyle: "fields" as const,
      ...(signal && { signal }),
    }
    const sparql: RunSparql = async (query) =>
      (await sparqlWorld({ ...options, body: { query } })).data

    // Old values are removed last, so a failed write never loses a memory. Only
    // values read before the import are removed, so two writers that replace the
    // same document at once can't remove each other's new version.
    const outdated = await findOutdatedValues(sparql, memories)
    await importWorld({
      ...options,
      body: { data: memories.data, contentType: "application/trig" },
    })
    await removeValues(sparql, memories.graph, outdated)
    return memories.ids.map((id) => ({ id, status: "done" }) as const)
  }

  return {
    async add(namespace, request, options) {
      const [result] = await write(namespace, [request], options?.abortSignal)
      return result!
    },
    documents: {
      async batchAdd(namespace, { documents }, options) {
        const results = await write(namespace, documents, options?.abortSignal)
        return { results, count: results.length, failed: 0 }
      },
      get: unsupported,
      update: unsupported,
      delete: unsupported,
      uploadFile: unsupported,
    },
    memories: { get: unsupported, forget: unsupported, forgetMatching: unsupported },
    search: unsupported,
    profile: unsupported,
    profileMarkdown: unsupported,
    list: unsupported,
  }
}
