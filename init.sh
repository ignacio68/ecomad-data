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
expected_bun=$(bun -e 'console.log(require("./package.json").packageManager.split("bun@")[1])')
[ "$(bun --version)" = "$expected_bun" ] ||
	abort "Bun $(bun --version) does not match packageManager in package.json ($expected_bun)"
echo "✔ Bun $expected_bun"

for bin in biome tsc; do
	[ -x "node_modules/.bin/$bin" ] ||
		abort "Missing node_modules/.bin/$bin. Run: bun install --ignore-scripts"
done
echo "✔ Dependencies installed"

in_progress=$(bun -e 'const { features } = await Bun.file("feature_list.json").json(); console.log(features.filter(f => f.status === "in_progress").length)') ||
	abort "feature_list.json does not parse"
[ "$in_progress" -le 1 ] ||
	abort "feature_list.json has $in_progress features in_progress (at most 1)"
echo "✔ feature_list.json: $in_progress feature in_progress"

run "Biome" bun run check
run "tsc" bun run typecheck
run "bun test" bun test
run "Doc paths" scripts/check-doc-refs.sh

echo
if [ ${#failed[@]} -gt 0 ]; then
	echo "✘ Failed: ${failed[*]}"
	exit 1
fi
echo "✔ All green"
