import type { SupermemoryInterface } from "@wazootech/memsdk"

export interface WorldsMemoryClientOptions {
  worldsClient: unknown
  defaultWorldId: string
}

export function createSupermemory(
  _options: WorldsMemoryClientOptions,
): SupermemoryInterface {
  throw new Error("createSupermemory is not implemented yet")
}
