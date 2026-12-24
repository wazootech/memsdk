import { MEMORY_PREDICATES, type SerializedMemories } from "./serialize-memories.js"

/** RunSparql sends one SPARQL request to the world and returns its answer. */
export type RunSparql = (query: string) => Promise<unknown>

/** StoredValue names one stored fact by the SHA-256 of its text. */
interface StoredValue {
  subject: string
  predicate: string
  hash: string
}

/**
 * Worlds refuses a query over 20,000 characters and returns at most 1,000 rows.
 * These limits leave room for the rest of the query.
 */
const MAX_LIST_LENGTH = 15_000
const MAX_LIST_ITEMS = 100

/**
 * findOutdatedValues returns the stored values that a write replaces: fields
 * with another value now, and fields that the new version leaves out. It reads
 * hashes, so long memories are neither downloaded nor repeated in a query.
 */
export async function findOutdatedValues(
  sparql: RunSparql,
  { graph, values, reusable }: SerializedMemories,
): Promise<StoredValue[]> {
  const outdated: StoredValue[] = []
  const predicates = Object.values(MEMORY_PREDICATES)
    .map((iri) => `<${iri}>`)
    .join(" ")
  for (const subjects of lists(reusable.map((subject) => `<${subject}>`))) {
    const answer = await sparql(
      `SELECT ?s ?p (SHA256(STR(?o)) AS ?hash) WHERE {
  VALUES ?s { ${subjects} }
  VALUES ?p { ${predicates} }
  GRAPH <${graph}> { ?s ?p ?o }
}`,
    )
    for (const stored of storedValues(answer)) {
      const text = values.get(stored.subject)?.get(stored.predicate)
      if (text === undefined || (await sha256(text)) !== stored.hash) {
        outdated.push(stored)
      }
    }
  }
  return outdated
}

/** removeValues deletes exactly the given values from the graph. */
export async function removeValues(
  sparql: RunSparql,
  graph: string,
  stored: StoredValue[],
): Promise<void> {
  const rows = stored.map((v) => `(<${v.subject}> <${v.predicate}> "${v.hash}")`)
  for (const list of lists(rows)) {
    await sparql(
      `DELETE { GRAPH <${graph}> { ?s ?p ?o } } WHERE {
  VALUES (?s ?p ?hash) { ${list} }
  GRAPH <${graph}> { ?s ?p ?o }
  FILTER(SHA256(STR(?o)) = ?hash)
}`,
    )
  }
}

/** lists joins items into as few lists as the query limits allow. */
function lists(items: string[]): string[] {
  const groups: string[][] = []
  let length = 0
  for (const item of items) {
    const group = groups.at(-1)
    length += item.length + 1
    if (group && group.length < MAX_LIST_ITEMS && length <= MAX_LIST_LENGTH) {
      group.push(item)
    } else {
      groups.push([item])
      length = item.length + 1
    }
  }
  return groups.map((group) => group.join(" "))
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
}

/** storedValues reads the SPARQL JSON results, which the client types as unknown. */
function storedValues(answer: unknown): StoredValue[] {
  type Row = Partial<Record<"s" | "p" | "hash", { value: string }>>
  const bindings = (answer as { results?: { bindings?: Row[] } } | null)?.results
    ?.bindings
  if (!Array.isArray(bindings)) throw new Error("Worlds returned no query results")
  return bindings.map(({ s, p, hash }) => {
    if (!s || !p || !hash) throw new Error("Worlds returned an incomplete result")
    return { subject: s.value, predicate: p.value, hash: hash.value }
  })
}
