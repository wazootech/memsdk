import type { DocumentBatchAddParams } from "@wazootech/memsdk"

/** MEMORY_FIELDS are the document fields stored as `urn:memsdk:<field>` facts. */
export const MEMORY_FIELDS = [
  "content",
  "date",
  "supportingContext",
  "metadata",
  "group",
] as const

/** SerializedMemories is one write: its TriG, and what later steps need from it. */
export interface SerializedMemories {
  graph: string
  data: string
  /** The document IDs in input order, generated where the input had none. */
  ids: string[]
  /** The stored text of each field, by subject IRI and then predicate IRI. */
  values: Map<string, Map<string, string>>
  /** Subjects whose ID the caller supplied, so the world may already have them. */
  reusable: string[]
}

/** serializeMemories wraps Turtle statements in a TriG named graph. */
export function serializeMemories(
  namespace: string,
  documents: DocumentBatchAddParams["documents"],
): SerializedMemories {
  if (!namespace.trim()) throw new Error("A namespace is required")
  const graph = `urn:memsdk:container:${encodeURIComponent(namespace)}`
  const values: SerializedMemories["values"] = new Map()
  const reusable = new Set<string>()
  const ids = documents.map((document) => {
    const id = document.id ?? crypto.randomUUID()
    if (!id.trim()) throw new Error("Document IDs cannot be blank")
    const subject = `urn:memsdk:doc:${encodeURIComponent(id)}`
    if (document.id !== undefined) reusable.add(subject)
    // A batch that repeats an ID keeps its last document, like separate calls.
    values.set(subject, fieldValues(document))
    return id
  })
  const statements = [...values].map(([subject, fields]) => {
    const pairs = [...fields].map(([p, text]) => `<${p}> ${JSON.stringify(text)}`)
    return `<${subject}> ${pairs.join(" ; ")} .`
  })
  const data = `<${graph}> {\n${statements.join("\n")}\n}`
  return { graph, data, ids, values, reusable: [...reusable] }
}

function fieldValues(document: DocumentBatchAddParams["documents"][number]) {
  const fields = new Map<string, string>()
  for (const field of MEMORY_FIELDS) {
    const value = document[field]
    if (value === undefined) continue
    const text = typeof value === "string" ? value : JSON.stringify(value)
    fields.set(`urn:memsdk:${field}`, text)
  }
  return fields
}
