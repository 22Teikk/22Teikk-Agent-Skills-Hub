---
description: Implement tasks incrementally — build, test, verify, commit. Add "auto" to run the whole plan in one approved pass, or "ultra" to also run independent tasks in parallel worktrees.
---

Run `bash scripts/check-open-questions.sh`; if missing, apply the equivalent spec skill gate. Stop for unresolved questions. Read `incremental-implementation`, `test-driven-development`, and `code-review-and-quality` with its bundled `references/omp-workflow-routing.md`. Read the selected SPEC, REQUEST, and PROJECT (use documented fallbacks), and load skills for the task's platform. Ignore legacy model tier hints. Preserve existing build, CI, DI, state and logging.

Use `.teikk/tasks/todo.md` Current task, then its section in `plan.md`; resume `[~]` or take the next `[ ]` when no current task is set. If todo is missing, derive it from the plan. Respect dependencies, approvals and explicit scope.

**Foundation gate:** Before starting or scheduling the first feature slice, require proven local checks for the affected scope, including `generic` projects. If checks are missing or unproven, add a blocking Phase 0 task to `plan.md` and `todo.md` if absent. Run `deterministic-checks-setup` for that task after the scaffold builds and outside parallel waves. Stop before feature work if proof is missing or the required Foundation work is outside approved scope. Missing CI alone does not block local setup.

Single mode runs one task; `auto` runs ready tasks sequentially inline; `ultra` batches only declared, dependency-free, disjoint waves, one `task` worker per wave task with `isolated: true`; apply the returned patches in plan order. On a patch conflict stop and fall back to sequential. If no wave qualifies, report sequential fallback. Never use a conversation checkpoint to roll back files.

Record the phase-start HEAD before the first task in `.teikk/tasks/phase-state.json` as `{ "Phase N": { "startSha": "<sha>" } }`. For each task, mark progress, verify its ACs, affected callers and edge cases, then record outcome and atomic task commit. Stop for failed or missing required evidence; do not mark failed work done. In a wave, integrate verified patches in dependency order and recheck affected behavior after integration. Do not revert user work or expand approval scope.

At phase exit, apply `phase-status.sh` (surface deferred work), `check-traceability.sh "Phase N"` (mapping syntax only), `check-phase-build.sh` (Build, Lint, optional Typecheck) and `check-phase-tests.sh` via `bash scripts/<name>`. Follow the SPEC Commands contract. Confirm mapped behavior actually ran. Review the integrated phase diff once using the routing reference; a Critical, REFUTED, or missing required review/check blocks advancement. Record reusable evidence only for an exact clean snapshot per the reference. Report commits, tests and lane outcomes; a phase pass is not a ship verdict.
