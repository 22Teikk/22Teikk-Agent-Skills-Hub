#!/usr/bin/env bash
# Moves the active feature's workflow artifacts to .teikk/archive/<date>-<slug>/
# so the next feature starts from empty slots.
#
# Usage: archive-feature.sh <kebab-case-slug> [tasks]
#   tasks — move only the plan, todo and phase state (new plan, same spec)
set -uo pipefail

ROOT="${REPO_ROOT:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}"
SLUG="${1:-}"
MODE="${2:-all}"

fail() {
  echo "✗ archive-feature — $1" >&2
  exit 1
}

[[ "$SLUG" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || fail "usage: archive-feature.sh <kebab-case-slug> [tasks]"

FILES=(tasks/plan.md tasks/todo.md tasks/phase-state.json)
case "$MODE" in
  tasks) ;;
  all) FILES+=(spec/REQUEST.md spec/SPEC.md SPEC.md SHIP-REPORT.md cache/ship-reports.md) ;;
  *) fail "unknown mode '$MODE'; pass 'tasks' or nothing" ;;
esac

FOUND=()
for f in "${FILES[@]}"; do
  [[ -f "$ROOT/.teikk/$f" ]] && FOUND+=("$f")
done
if [[ ${#FOUND[@]} -eq 0 ]]; then
  echo "✓ archive-feature — nothing to archive"
  exit 0
fi

BASE="$ROOT/.teikk/archive/$(date +%Y-%m-%d)-$SLUG"
DEST="$BASE"
n=2
while [[ -e "$DEST" ]]; do
  DEST="$BASE-$n"
  n=$((n + 1))
done

# .teikk/ is gitignored, so this archive is the only copy: copy and verify
# everything before removing any original.
for f in "${FOUND[@]}"; do
  mkdir -p "$DEST/$(dirname "$f")" && cp -p "$ROOT/.teikk/$f" "$DEST/$f" && cmp -s "$ROOT/.teikk/$f" "$DEST/$f" || {
    rm -rf "$DEST"
    fail "could not copy .teikk/$f; nothing was moved"
  }
done

for f in "${FOUND[@]}"; do
  rm "$ROOT/.teikk/$f" || fail "archived to ${DEST#"$ROOT"/} but could not remove .teikk/$f; remove it by hand before writing new files"
done

echo "✓ archive-feature — moved ${#FOUND[@]} file(s) to ${DEST#"$ROOT"/}"
