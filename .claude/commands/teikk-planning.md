---
description: Break work into small verifiable tasks with acceptance criteria and dependency ordering
---

**Open Questions gate:** Run `bash scripts/check-open-questions.sh` from the repo root before planning. On a non-zero exit, stop and resolve or defer each `- [ ]` in `.teikk/spec/SPEC.md` `## Open Questions` (mark `- [x]` to resolve, `- [~]` to defer). If script is missing (older installs), fall back to the manual check in `planning-and-task-breakdown` Step 1.

Invoke the teikk-agents-skills:planning-and-task-breakdown skill.

Read the existing spec (`.teikk/spec/SPEC.md` first, fall back to `.teikk/SPEC.md`) and relevant codebase sections, then:

1. Enter plan mode — read only, no code changes
2. Extract **Platform**, **Architecture Decisions**, **Observability** from the spec — if missing, stop and ask user to update spec first
3. Identify the dependency graph between components
4. Inspect existing build, lint, types, tests, CI and platform tooling. Reuse them. For new projects or missing/unproven local checks, add a blocking **Phase 0 Foundation** task using the `deterministic-checks-setup` skill, after a buildable scaffold and before feature slices. For existing projects with proven checks in scope, record the evidence and skip setup. Add other Foundation work only for capabilities that block this scope. Do not wait for CI to prove local checks.
5. Slice work vertically (one complete path per task, not horizontal layers)
6. Write tasks with acceptance criteria linking to **behavioral tests** (not mocks, not labels):
   - Format: `- [ ] [AC] → `TestClass.testMethod` (unit | integration | e2e)`
   - ✓ `Total is calculated → TransactionDaoTest.insertAndSum (integration, Room in-memory)`
   - ✗ `UI shows data → ExampleInstrumentedTest` (boilerplate)
   - ✗ `User sees button → mock repository returns true` (mock-only)
   - Tag skills/personas per platform: Android → `android-ui-kotlin`, add `compose-animations` when motion is in scope, `android-data-and-concurrency-kotlin`, `android-di-and-build` + `kotlin-specialist` (Kotlin) or `android-java-specialist` (Java); iOS → `swift-expert`; Flutter → `flutter-ui`, add `flutter-animations` when Flutter motion is in scope, `flutter-state-bloc` (or `flutter-state-riverpod` in Riverpod projects), `flutter-data-and-concurrency`, `flutter-di-and-build` + `flutter-expert`; Cross-platform → `mobile-app-developer`
7. Add checkpoints between phases
8. **Traceability checklist** — map each AC to a planned behavioral test. A mapping checks syntax only; execute the behavior to prove the AC. Use the project's real data layer for persistence ACs. Boundary mocks are fine; tautological mock assertions and label-only tests do not count.
9. Present plan for human review

If `.teikk/tasks/plan.md` already exists: when revising the same plan, edit it in place and keep the state of finished tasks. When it belongs to other or finished work, first run `bash scripts/archive-feature.sh <kebab-slug-of-the-old-plan> tasks`, which moves the old plan, todo and phase state to `.teikk/archive/`; if it exits non-zero, stop and report its output without writing.

Save plan to `.teikk/tasks/plan.md`. Test mappings feed `/teikk-ship` Phase B traceability gate.

Immediately after, write `.teikk/tasks/todo.md` per `planning-and-task-breakdown` Step 6 — one checkbox line per task (title matching `## Task N:` heading in `plan.md`), a `**Current task:**` pointer at top, all unchecked for a new plan. This is the small index `/teikk-build`/test/review/ship read on every resume instead of re-scanning the full plan.
