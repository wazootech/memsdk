/**
 * check-package installs the packed or published form of this package into an
 * empty project and uses it the way a consumer would: it loads on Node.js, Bun
 * and Deno, and its types compile without `skipLibCheck`. The source tests
 * cannot see a missing file or a wrong `exports` path.
 *
 * Usage: `bun scripts/check-package.ts [target]`. The target is a tarball path
 * or `<package name>@<version>`. Without one, it packs the current `dist/`, so
 * run `bun run build` first.
 */
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import process from "node:process"

const repository = resolve(import.meta.dirname, "..")
const { name } = JSON.parse(readFileSync(join(repository, "package.json"), "utf8")) as {
  name: string
}
const project = mkdtempSync(join(tmpdir(), "check-package-"))

/** run runs a command in the project and returns its output; throws on failure. */
function run(command: string, args: string[]): string {
  const result = spawnSync(command, args, {
    cwd: project,
    encoding: "utf8",
    shell: process.platform === "win32",
  })
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${result.stdout}${result.stderr}`,
    )
  }
  return result.stdout.trim()
}

function install(argument: string | undefined): void {
  writeFileSync(join(project, "package.json"), '{"private":true,"type":"module"}')
  let target = argument
  if (target === undefined) {
    const packed = spawnSync(
      "npm",
      ["pack", "--silent", "--ignore-scripts", "--pack-destination", project],
      {
        cwd: repository,
        encoding: "utf8",
        shell: process.platform === "win32",
      },
    )
    if (packed.status !== 0) throw new Error(`npm pack failed:\n${packed.stderr}`)
    target = join(project, packed.stdout.trim().split("\n").at(-1)!)
  } else if (!target.startsWith(`${name}@`)) {
    target = resolve(target)
  }
  // Without --prefer-online, a retry reuses npm's 5-minute-old listing.
  run("npm", ["install", "--prefer-online", "--no-audit", "--no-fund", target])
}

const probe = `import { supermemoryCompatibility } from "${name}"
if (typeof supermemoryCompatibility !== "object" || supermemoryCompatibility === null) {
  throw new Error("supermemoryCompatibility is missing")
}
console.log("ok")
`

const types = `import type { MemsdkInterface } from "${name}"
export type Client = MemsdkInterface
`

try {
  install(process.argv[2])
  writeFileSync(join(project, "probe.mjs"), probe)
  writeFileSync(join(project, "types.ts"), types)
  for (const [runtime, args] of [
    ["node", ["probe.mjs"]],
    ["bun", ["probe.mjs"]],
    ["deno", ["run", "--allow-read", "--allow-env", "probe.mjs"]],
  ] as const) {
    if (run(runtime, [...args]) !== "ok")
      throw new Error(`${runtime} did not load ${name}`)
    console.log(`${runtime}: loads ${name}`)
  }
  const tsc = join(repository, "node_modules/typescript/bin/tsc")
  const flags =
    "--ignoreConfig --noEmit --strict --module nodenext --target es2022 --lib es2022,dom --skipLibCheck false"
  run("node", [tsc, ...flags.split(" "), "types.ts"])
  console.log("tsc: types compile")
} finally {
  rmSync(project, { recursive: true, force: true })
}
