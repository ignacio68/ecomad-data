#!/usr/bin/env bash
# Fails if the harness docs cite a repo path that does not exist.
# Checks relative markdown links and backtick paths under known top-level
# folders or known root files. Adapted from scripts/check-doc-refs.sh of
# ecomad-app.
set -uo pipefail

cd "$(dirname "$0")/.."

root_files=' AGENTS.md CLAUDE.md README.md LICENSE init.sh feature_list.json
package.json bun.lock biome.json tsconfig.json .gitignore
.gitattributes '
root_files=${root_files//$'\n'/ }

docs=(AGENTS.md CLAUDE.md README.md docs/*.md .claude/skills/*/SKILL.md
	.claude/agents/*.md)

missing=0

check() {
	local doc=$1 ref=$2 path=$3
	case "$ref" in
	*'<'* | *'*'* | *'{'* | *'…'* | *'...'*) return ;;
	esac
	path=${path%%#*}
	[ -n "$path" ] || return
	[ -e "$path" ] && return
	# Local-only paths (out/, settings.local.json) are legitimate refs.
	git check-ignore -q --no-index "$path" && return
	echo "$doc: $ref"
	missing=1
}

for doc in "${docs[@]}"; do
	[ -f "$doc" ] || continue
	dir=$(dirname "$doc")

	while IFS= read -r link; do
		case "$link" in
		http:* | https:* | mailto:* | '#'*) continue ;;
		esac
		check "$doc" "$link" "$dir/$link"
	done < <(sed -E 's/`[^`]*`//g' "$doc" | grep -oE '\]\([^) ]+\)' |
		sed -E 's/^\]\((.*)\)$/\1/')

	while IFS= read -r span; do
		case "$span" in
		src/* | contracts/* | docs/* | fixtures/* | scripts/* | progress/* | .claude/* | .github/*) ;;
		*)
			case "$root_files" in
			*" $span "*) ;;
			*) continue ;;
			esac
			;;
		esac
		check "$doc" "$span" "${span%:[0-9]*}"
	done < <(grep -oE '`[^` ]+`' "$doc" | tr -d '`')
done

if [ "$missing" -ne 0 ]; then
	echo "Fix the paths above or turn examples into placeholders (<name>)." >&2
	exit 1
fi
