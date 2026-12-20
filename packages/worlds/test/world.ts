import { MemoryStore, WazooSparqlEngine } from "@wazootech/sparql-engine"
import { createClient, type ImportRequest } from "@wazootech/worlds-client"
import { WorldsSdk } from "@wazootech/worlds-sdk"
import { RdfjsQuadStore, RdfjsSearchIndex } from "@wazootech/worlds-sdk/rdfjs"
import { createSupermemory } from "@"

/** The length over which the Worlds API refuses a SPARQL request. */
const MAX_QUERY_LENGTH = 20_000

/** testWorld answers the adapter's requests with the real Worlds engine, in memory. */
export function testWorld() {
  const store = new MemoryStore()
  const sdk = new WorldsSdk({
    quadStore: new RdfjsQuadStore({ store }),
    searchIndex: new RdfjsSearchIndex(store),
    sparqlEngine: new WazooSparqlEngine({ store }),
  })
  const requests: string[] = []
  /** Names the request to fail, as it appears in `requests`. */
  const failing = new Set<string>()
  /** Runs before the named request, to act like another writer. */
  const before = new Map<string, () => Promise<unknown>>()

  async function transport(request: Parameters<typeof fetch>[0]) {
    if (!(request instanceof Request)) throw new Error("Expected a Request")
    const path = new URL(request.url).pathname.replace("/worlds/w_test/", "")
    const body = (await request.json()) as ImportRequest & { query: string }
    const name = path === "sparql" ? body.query.split(" ")[0]!.toLowerCase() : path
    requests.push(name)
    const act = before.get(name)
    before.delete(name)
    await act?.()
    if (failing.has(name)) return Response.json({ error: name }, { status: 500 })
    if (path === "import") {
      const { data, contentType = "text/turtle" } = body
      await sdk.import({ source: { kind: "serialized", contentType, data } })
      return Response.json({ imported: { quads: 1, chunks: 1 } })
    }
    if (path !== "sparql") return Response.json({ error: path }, { status: 404 })
    if (body.query.length > MAX_QUERY_LENGTH) {
      return Response.json({ error: "QUERY_TOO_LARGE" }, { status: 413 })
    }
    const result = await sdk.sparql({ query: body.query })
    return Response.json(result.kind === "select" ? result.data : { ok: true })
  }

  const memory = createSupermemory({
    worldsClient: createClient({
      baseUrl: "https://worlds.example",
      fetch: Object.assign(transport, { preconnect: fetch.preconnect }),
    }),
    defaultWorldId: "w_test",
  })

  /** facts lists a document's stored fields, sorted, as `field=text`. */
  function facts(namespace: string, id: string) {
    const graph = `urn:memsdk:container:${encodeURIComponent(namespace)}`
    const subject = `urn:memsdk:doc:${encodeURIComponent(id)}`
    return store
      .getQuads(null, null, null, null)
      .filter((quad) => quad.graph.value === graph && quad.subject.value === subject)
      .map((q) => `${q.predicate.value.replace("urn:memsdk:", "")}=${q.object.value}`)
      .sort()
  }
  return { memory, requests, failing, before, facts, sdk }
}
