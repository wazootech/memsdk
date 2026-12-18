import type { DocumentBatchAddParams, MemsdkInterface } from "@wazootech/memsdk"
import { importWorld, reindexWorld, type Client } from "@wazootech/worlds-client"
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
    const { data, ids } = serializeMemories(namespace, documents)
    const options = {
      client,
      path: { worldId },
      throwOnError: true as const,
      responseStyle: "fields" as const,
      ...(signal && { signal }),
    }
    await importWorld({
      ...options,
      body: { data, contentType: "application/trig" },
    })
    const { data: index } = await reindexWorld(options)
    if (index.status === "completed_with_vector_errors") {
      throw new Error("Worlds imported the documents but vector sync failed")
    }
    const status = index.status === "completed" ? "done" : "indexing"
    return ids.map((id) => ({ id, status }) as const)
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
