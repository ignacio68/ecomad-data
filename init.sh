#!/usr/bin/env bash
# Tells whether the repo is healthy. Exits non-zero if anything fails.
set -uo pipefail

cd "$(dirname "$0")"

failed=()

run() {
	local name=$1
	shift
	echo
	echo "▶ $name"
	if "$@"; then
		echo "✔ $name"
	else
		echo "✘ $name"
		failed+=("$name")
	fi
}

abort() {
	echo "✘ $1" >&2
	exit 1
}

command -v bun > /dev/null || abort "Bun is not installed"
expected_bun=$(tr -d '[:space:]' < .bun-version)
[ "$(bun --version)" = "$expected_bun" ] ||
	abort "Bun $(bun --version) does not match .bun-version ($expected_bun)"
echo "✔ Bun $expected_bun"

for bin in biome tsc; do
	[ -x "node_modules/.bin/$bin" ] ||
		abort "Missing node_modules/.bin/$bin. Run: bun install --ignore-scripts"
done
echo "✔ Dependencies installed"

run "Biome" bun run check
run "tsc" bun run typecheck
run "bun test" bun test

echo
if [ ${#failed[@]} -gt 0 ]; then
	echo "✘ Failed: ${failed[*]}"
	exit 1
fi
echo "✔ All green"
