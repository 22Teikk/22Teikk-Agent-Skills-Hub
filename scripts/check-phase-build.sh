#!/usr/bin/env bash
set -uo pipefail

ROOT="${REPO_ROOT:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}"
SPEC=""
for path in .teikk/spec/SPEC.md .teikk/SPEC.md; do
  [[ -f "$ROOT/$path" ]] && { SPEC="$ROOT/$path"; break; }
done
[[ -n "$SPEC" ]] || { echo "✗ check-phase-build — no SPEC.md found"; exit 1; }

# Labels are read only from "## Commands" so prose like "Build: Gradle 8.7" in Tech Stack is ignored.
# SPECs without that heading fall back to a whole-file scan.
SCOPED=$(awk '/^##[[:space:]]+Commands/ { print 1; exit }' "$SPEC")

command_for() {
  local label="$1"
  awk -v label="$label" -v scoped="${SCOPED:-0}" '
    /^##[[:space:]]/ { in_cmds = (!scoped || $0 ~ /^##[[:space:]]+Commands/) }
    BEGIN { in_cmds = !scoped }
    in_cmds && $0 ~ "^[[:space:]]*" label ":[[:space:]]*" {
      line = $0
      sub("^[[:space:]]*" label ":[[:space:]]*", "", line)
      sub(/[[:space:]]+$/, "", line)
      sub(/^`[[:space:]]*/, "", line)
      sub(/[[:space:]]*`$/, "", line)
      print line
      found = 1
      exit
    }
    END { if (!found) exit 1 }
  ' "$SPEC"
}

run_command() {
  local label="$1"
  local command="$2"
  echo "→ ${label}: $command"
  bash -c "$command" || { echo "✗ check-phase-build — ${label} command failed"; exit 1; }
}

for label in Build Lint Test; do
  command=$(command_for "$label")
  [[ -n "$command" ]] || { echo "✗ check-phase-build — SPEC.md must declare ${label}:"; exit 1; }
  case "$label" in
    Build) BUILD=$command ;;
    Lint) LINT=$command ;;
  esac
done
if TYPECHECK=$(command_for Typecheck) && [[ -z "$TYPECHECK" ]]; then
  echo "✗ check-phase-build — Typecheck: must be an executable command when declared"
  exit 1
fi

cd -- "$ROOT" || exit 1
case "$BUILD" in
  'N/A — '*)
    echo "→ Build: $BUILD" ;;
  N/A|'N/A '*)
    echo "✗ check-phase-build — Build: N/A — <reason> requires a reason"
    exit 1 ;;
  *) run_command Build "$BUILD" ;;
esac
run_command Lint "$LINT"
if [[ -n "$TYPECHECK" ]]; then
  run_command Typecheck "$TYPECHECK"
fi
echo "✓ check-phase-build — declared build/lint/type checks passed (see any Build: N/A above)"
