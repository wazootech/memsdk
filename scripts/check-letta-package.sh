#!/usr/bin/env bash
# Installs the packed Letta adapter in an empty project and loads it in Node.js,
# Bun and Deno.
#
# Usage: scripts/check-letta-package.sh <letta.tgz> [core.tgz]
# Give core's tarball to test the adapter with this checkout's core. Without it,
# npm installs core from the registry.
set -euo pipefail

tarballs=()
for file in "$@"; do tarballs+=("$(realpath "$file")"); done

cd "$(mktemp -d)"
echo '{"type":"module","private":true}' > package.json
npm install --no-audit --no-fund "${tarballs[@]}"
cat > probe.mjs <<'JS'
import { LettaMemoryClient } from "@wazootech/memsdk-letta"
if (typeof LettaMemoryClient !== "function") throw new Error("LettaMemoryClient is missing")
JS

for runtime in "node" "bun" "deno run --allow-all"; do
  # Word splitting is wanted: Deno needs its subcommand and flags.
  # shellcheck disable=SC2086
  $runtime probe.mjs
  echo "${runtime%% *}: loads @wazootech/memsdk-letta"
done
