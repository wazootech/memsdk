import { describe, expect, it } from "bun:test"
import { createSupermemory } from "@"

describe("@wazootech/memsdk-worlds exports", () => {
  it("exposes an explicit Worlds factory stub", () => {
    expect(() =>
      createSupermemory({ worldsClient: {}, defaultWorldId: "world_1" }),
    ).toThrow("createSupermemory is not implemented yet")
  })
})
