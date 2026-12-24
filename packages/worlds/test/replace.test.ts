import { expect, it } from "bun:test"
import { testWorld } from "./world.js"

// Written out, so a changed predicate in the adapter fails these tests.
const text = "https://schema.org/text"
const date = "http://purl.org/dc/terms/date"
const group = "https://schema.wazoo.dev/group"

const paris = {
  id: "city",
  content: "Lives in Paris",
  group: { room: "home" },
  date: "2025",
}
const rome = { id: "city", content: "Lives in Rome", date: "2025" }
const stored = {
  paris: [`${date}=2025`, `${text}=Lives in Paris`, `${group}={"room":"home"}`],
  rome: [`${date}=2025`, `${text}=Lives in Rome`],
}

it("replaces changed fields, drops omitted ones and keeps equal ones", async () => {
  const { memory, requests, facts, sdk } = testWorld()
  await memory.add("user-1", paris)
  expect(requests).toEqual(["select", "import"])
  await memory.add("user-1", rome)
  expect(requests.slice(2)).toEqual(["select", "import", "delete"])
  expect(facts("user-1", "city")).toEqual(stored.rome)
  const { results } = await sdk.search({ query: "Paris" })
  expect(results).toEqual([])
  const found = await sdk.search({ query: "Rome" })
  expect(found.results).toHaveLength(1)
})

it("leaves other namespaces, documents and foreign facts alone", async () => {
  const { memory, facts, sdk } = testWorld()
  await memory.add("user-1", paris)
  await memory.add("user-2", paris)
  await memory.add("user-1", { ...paris, id: "city2" })
  const note = `INSERT DATA { GRAPH <urn:memsdk:container:user-1> {
    <urn:memsdk:doc:city> <https://example.org/note> "kept" } }`
  await sdk.sparql({ query: note })
  await memory.add("user-1", rome)
  expect(facts("user-1", "city")).toEqual([
    `${date}=2025`,
    "https://example.org/note=kept",
    `${text}=Lives in Rome`,
  ])
  expect(facts("user-2", "city")).toEqual(stored.paris)
  expect(facts("user-1", "city2")).toEqual(stored.paris)
})

it("keeps the last document when a batch repeats an ID", async () => {
  const { memory, facts } = testWorld()
  await memory.add("user-1", { id: "city", content: "Lives in Oslo" })
  const { results } = await memory.documents.batchAdd("user-1", {
    documents: [paris, rome],
  })
  expect(results.map(({ id }) => id)).toEqual(["city", "city"])
  expect(facts("user-1", "city")).toEqual(stored.rome)
})

it("keeps the old version when a step fails, and a retry finishes", async () => {
  for (const [step, left] of [
    ["select", stored.paris],
    ["import", stored.paris],
    ["delete", [...stored.paris, `${text}=Lives in Rome`].sort()],
  ] as const) {
    const { memory, failing, facts } = testWorld()
    await memory.add("user-1", paris)
    failing.add(step)
    await expect(memory.add("user-1", rome)).rejects.toBeDefined()
    expect(facts("user-1", "city")).toEqual([...left])
    failing.clear()
    await memory.add("user-1", rome)
    expect(facts("user-1", "city")).toEqual(stored.rome)
  }
})

it("does not remove the version that another writer adds meanwhile", async () => {
  const { memory, before, facts } = testWorld()
  await memory.add("user-1", paris)
  const oslo = { id: "city", content: "Lives in Oslo" }
  before.set("import", () => memory.add("user-1", oslo))
  await memory.add("user-1", rome)
  expect(facts("user-1", "city")).toContain(`${text}=Lives in Oslo`)
  expect(facts("user-1", "city")).toContain(`${text}=Lives in Rome`)
  expect(facts("user-1", "city")).not.toContain(`${text}=Lives in Paris`)
})

it("replaces long memories and large batches within the query limit", async () => {
  const { memory, requests, facts } = testWorld()
  const batch = (version: string) => ({
    documents: Array.from({ length: 250 }, (_, n) => ({
      id: `${"é".repeat(40)}${n}`,
      content: `${version} ${n} ${"long ".repeat(n === 0 ? 10_000 : 1)}`,
    })),
  })
  await memory.documents.batchAdd("user-1", batch("old"))
  requests.length = 0
  const { documents } = batch("new")
  await memory.documents.batchAdd("user-1", { documents })
  expect(requests.filter((name) => name === "import")).toHaveLength(1)
  for (const { id, content } of documents) {
    expect(facts("user-1", id)).toEqual([`${text}=${content}`])
  }
})
