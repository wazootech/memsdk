import { expect, it } from "bun:test"
import { createClient, type ImportRequest } from "@wazootech/worlds-client"
import { createSupermemory } from "@"

function fixture(status = "completed", failure = "") {
  const paths: string[] = []
  const imports: ImportRequest[] = []
  const transport = async (request: Parameters<typeof fetch>[0]) => {
    if (!(request instanceof Request)) throw new Error("Expected a Request")
    const path = new URL(request.url).pathname
    paths.push(path)
    if (failure && path.endsWith(failure))
      return Response.json({ error: "failed" }, { status: 500 })
    if (path.endsWith("/import")) {
      imports.push((await request.json()) as ImportRequest)
      return Response.json({ imported: { quads: 1, chunks: 0 } })
    }
    return Response.json({ ok: true, status, processedQuadCount: 1, chunkRowCount: 1 })
  }
  const worldsClient = createClient({
    baseUrl: "https://worlds.example",
    fetch: Object.assign(transport, { preconnect: fetch.preconnect }),
  })
  const memory = createSupermemory({ worldsClient, defaultWorldId: "w_test" })
  return { memory, paths, imports }
}

const writes = ["/worlds/w_test/import", "/worlds/w_test/reindex"]

it("writes escaped Turtle statements inside the namespace graph before reindexing", async () => {
  const { memory, paths, imports } = fixture()
  const content = 'He said "hi".\n} <urn:example> \\'
  const metadata = { rating: 5 }
  expect(await memory.add("user 1", { id: "x>y", content, metadata })).toEqual({
    id: "x>y",
    status: "done",
  })
  expect(paths).toEqual(writes)
  expect(imports[0]?.contentType).toBe("application/trig")
  expect(imports[0]?.data).toContain("<urn:memsdk:container:user%201> {")
  expect(imports[0]?.data).toContain(
    `<urn:memsdk:doc:x%3Ey> mem:content ${JSON.stringify(content)}`,
  )
  expect(imports[0]?.data).toContain(
    `mem:metadata ${JSON.stringify(JSON.stringify(metadata))}`,
  )
})

it("batches a generated ID and a supplied ID in input order with one reindex", async () => {
  const { memory, paths, imports } = fixture()
  const result = await memory.documents.batchAdd("team", {
    documents: [{ content: "first" }, { content: "second", id: "two" }],
  })
  expect(paths).toEqual(writes)
  const id = result.results[0]!.id
  expect(id).toBeTruthy()
  expect(imports[0]?.data).toContain(`<urn:memsdk:doc:${id}> mem:content "first"`)
  expect(imports[0]?.data).toContain('<urn:memsdk:doc:two> mem:content "second"')
  expect(result).toEqual({
    results: [
      { id, status: "done" },
      { id: "two", status: "done" },
    ],
    count: 2,
    failed: 0,
  })
})

it("skips empty batches and rejects unsupported methods without requests", async () => {
  const { memory, paths } = fixture()
  expect(await memory.documents.batchAdd("team", { documents: [] })).toEqual({
    results: [],
    count: 0,
    failed: 0,
  })
  await expect(memory.search("team", { query: "x" })).rejects.toThrow("not implemented")
  expect(paths).toEqual([])
})

it("does not reindex a failed import", async () => {
  const { memory, paths } = fixture("completed", "/import")
  await expect(memory.add("team", { content: "x" })).rejects.toBeDefined()
  expect(paths).toEqual(writes.slice(0, 1))
})

it("reports unfinished indexing and surfaces reindex errors", async () => {
  const pending = fixture("in_progress")
  expect((await pending.memory.add("team", { content: "x" })).status).toBe("indexing")
  for (const { memory, paths } of [
    fixture("completed_with_vector_errors"),
    fixture("completed", "/reindex"),
  ]) {
    await expect(memory.add("team", { content: "x" })).rejects.toBeDefined()
    expect(paths).toEqual(writes)
  }
})
