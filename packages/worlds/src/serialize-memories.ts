import type { DocumentBatchAddParams } from "@wazootech/memsdk"

/** serializeMemories wraps Turtle statements in a TriG named graph. */
export function serializeMemories(
  namespace: string,
  documents: DocumentBatchAddParams["documents"],
) {
  if (!namespace.trim()) throw new Error("A namespace is required")
  const graph = `<urn:memsdk:container:${encodeURIComponent(namespace)}>`
  const ids = documents.map(({ id }) => id ?? crypto.randomUUID())
  const statements = documents.map((document, index) => {
    const id = ids[index]!
    if (!id.trim()) throw new Error("Document IDs cannot be blank")
    const subject = `<urn:memsdk:doc:${encodeURIComponent(id)}>`
    const fields = [`mem:content ${JSON.stringify(document.content)}`]
    for (const key of ["date", "supportingContext", "metadata", "group"] as const) {
      const value = document[key]
      if (value === undefined) continue
      const text = typeof value === "string" ? value : JSON.stringify(value)
      fields.push(`mem:${key} ${JSON.stringify(text)}`)
    }
    return `${subject} ${fields.join(" ; ")} .`
  })
  const data = `@prefix mem: <urn:memsdk:> .\n${graph} {\n${statements.join("\n")}\n}`
  return { data, ids }
}
