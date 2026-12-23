---
description: Verify release evidence and synthesize a go/no-go decision
---

Invoke the teikk-agents-skills:shipping-and-launch skill.

Run independent review lanes in one parallel batch, then merge their reports and verify the release checks.

## Phase A — Parallel fan-out

Run `code-reviewer` and an independent `adversarial-reviewer` for production, regardless of diff size. Add `security-auditor`, `test-engineer` or `ui-ux-tester` when trust boundaries, cross-layer proof or UI/device checks warrant them. Append reports to `.teikk/cache/ship-reports.md` under `## <persona>`; record unavailable required lanes and reasons. Never substitute self-review for independence.

## Phase B — Skill-based ship checks

Read `.teikk/spec/PROJECT.yaml` (fall back to `.teikk/PROJECT.yaml`) for `domain`, `e2e`, `platform`; otherwise read from `.teikk/spec/SPEC.md`.

**Task Index sanity:** `.teikk/tasks/todo.md` should have only `[x]` lines — any `[ ]`/`[~]` means the plan isn't finished; surface immediately (this is in addition to the traceability gate below).

Run each check by loading the named skill — don't paraphrase the check, the skill is the source of truth:

| Concern | Skill |
|---------|-------|
| Logging / telemetry hygiene | `observability-and-instrumentation` |
| README, ADRs, changelog | `documentation-and-adrs` |
| Required CI checks passed and merge enforcement verified (skip if `ci: none`) | `ci-cd-and-automation` — inspect existing PR/MR results and protection; do not set up checks during SHIP |
| Atomic commits, clean history | `git-workflow-and-versioning` |
| Security hardening | `security-and-hardening` |
| **SPEC↔Test traceability (hard gate)** | Use the spec's Traceability Matrix to connect each required AC to behavioral checks that actually ran. Mapping syntax, mock tautologies, boilerplate and label-only checks are not evidence. |
| Store readiness (mobile store releases) | `mobile-app-developer` — applicable current store policies and project release-health requirements |

E2E (opt-in, per spec `E2E:` field): Maestro → `android-e2e-maestro`; XCUITest → `swift-expert`; `integration_test` → `flutter-e2e`; `none` → skip silently.

## Phase C — Decision and rollback

Read full persona reports back from `.teikk/cache/ship-reports.md` (do not rely on live conversation — compaction may have happened).

Use the `shipping-and-launch` skill's bundled `references/ship-decision-template.md` for both Phase C verdict and Phase D persisted report verbatim — it owns the canonical structure (two-tier verdict: GO production / GO demo / NO-GO).

**Verdict semantics this prompt adds:**
- A required AC `FAIL` or `UNPROVEN`, a safety blocker, or `REFUTED` means `NO-GO` in either tier. `UNREFUTED` alone proves no AC. Missing independent review blocks production regardless of diff size.

## Phase D — Persistent ship report

Write `.teikk/SHIP-REPORT.md` from the appendix template (overwrite — latest run is authoritative). Leave `.teikk/cache/ship-reports.md` in place for re-run debugging only.

## Telemetry

Unless `TEIKK_TELEMETRY=off`, if an emit helper exists in the current tool's installed hooks directory, source it and emit `verification_passed ok` / `verification_failed failed` with verdict + blocker count. On cross-persona duplicate findings emit `duplicate_detected ok`. Otherwise skip telemetry; it always fails open. See the `observability-and-instrumentation` skill's `references/observability-and-benchmark.md`.
