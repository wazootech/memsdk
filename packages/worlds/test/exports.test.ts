import { expect, it } from "bun:test"
import { testWorld } from "./world.js"

it("stores every field exactly in the namespace graph", async () => {
  const { memory, facts } = testWorld()
  const content = 'He said "hi".\n} <urn:example> \\ \\u0022 \u0001 日本 🦘'
  const metadata = { rating: 5, quote: '"\\' }
  const document = {
    id: "x>y",
    content,
    metadata,
    date: "2026-12-20",
    supportingContext: "Said at lunch",
    group: { room: "home" },
  }
  for (let n = 0; n < 2; n++) {
    expect(await memory.add("user 1", document)).toEqual({ id: "x>y", status: "done" })
    expect(facts("user 1", "x>y")).toEqual([
      "http://purl.org/dc/terms/date=2026-12-20",
      `https://schema.org/text=${content}`,
      'https://schema.wazoo.dev/group={"room":"home"}',
      `https://schema.wazoo.dev/metadata=${JSON.stringify(metadata)}`,
      "https://schema.wazoo.dev/supportingContext=Said at lunch",
    ])
  }
  await memory.add("user 1", { id: "x>y", content: "short" })
  expect(facts("user 1", "x>y")).toEqual(["https://schema.org/text=short"])
})

it("sends one import for new documents and never reindexes", async () => {
  const { memory, requests, facts } = testWorld()
  const { id } = await memory.add("team", { content: "alone" })
  const result = await memory.documents.batchAdd("team", {
    documents: [{ content: "first" }, { content: "second" }],
  })
  expect(requests).toEqual(["import", "import"])
  expect(facts("team", id)).toEqual(["https://schema.org/text=alone"])
  expect(result.results.map(({ id }) => facts("team", id))).toEqual([
    ["https://schema.org/text=first"],
    ["https://schema.org/text=second"],
  ])
  expect(result).toMatchObject({ count: 2, failed: 0 })
  expect(result.results.every(({ status }) => status === "done")).toBe(true)
})

it("skips empty batches and rejects unsupported methods without requests", async () => {
  const { memory, requests } = testWorld()
  expect(await memory.documents.batchAdd("team", { documents: [] })).toEqual({
    results: [],
    count: 0,
    failed: 0,
  })
  await expect(memory.search("team", { query: "x" })).rejects.toThrow("not implemented")
  expect(requests).toEqual([])
})

it("rejects when the import fails", async () => {
  const { memory, failing } = testWorld()
  failing.add("import")
  await expect(memory.add("team", { content: "x" })).rejects.toBeDefined()
})
