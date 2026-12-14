---
name: incremental-implementation
description: Delivers changes incrementally. Use when implementing any feature or change that touches more than one file. Use when you're about to write a large amount of code at once, or when a task feels too big to land in one step.
version: 1.0.0
platform: generic
depends-on: [git-workflow-and-versioning, planning-and-task-breakdown]
---

# Incremental Implementation

## Overview

Build in thin vertical slices — implement one piece, test it, verify it, then expand. Avoid implementing an entire feature in one pass. Each increment should leave the system in a working, testable state. This is the execution discipline that makes large features manageable.

## When to Use

- Implementing any multi-file change
- Building a new feature from a task breakdown
- Refactoring existing code
- Any time you're tempted to write more than ~100 lines before testing

**When NOT to use:** Single-file, single-function changes where the scope is already minimal.

## Resuming with the Task Index

Long features outlive a single context window — when context is cleared or a new session starts `/teikk-build`, do **not** re-read `.teikk/tasks/plan.md` in full to figure out where you left off. Read `.teikk/tasks/todo.md` first (see `planning-and-task-breakdown`'s Step 6 for its format): it is a small, O(1) lookup — one line per task plus a single `**Current task:**` pointer — built for exactly this resume moment.

**At the start of every `/teikk-build` invocation:**

1. Read `.teikk/tasks/todo.md`. Take the `**Current task:**` line as the starting point:
   - If it names a task marked `[~]` (in progress), that's the one you're resuming — jump straight to its `## Task N:` section in `plan.md` (do not re-read the rest of the plan).
   - If nothing is `[~]`, pick the first `[ ]` (pending) task instead.
2. Only now open `plan.md`, and only the section for that one task — description, ACs, verification steps, files. Skip every other task's detail.
3. Before writing code, flip that task's checkbox to `[~]` and update `**Current task:**` in `todo.md` — this is what makes the *next* resume O(1) too.
4. When the task's RED→GREEN→regression→build→commit cycle completes, flip its checkbox to `[x]`, and update `**Current task:**` to the next `[ ]` task (or clear it if none remain).

This keeps `todo.md` as the single cheap artifact every session reads on resume, and `plan.md` as the expensive artifact you only ever read one section of at a time.

## Phase Exit

Record phase-start HEAD in `.teikk/tasks/phase-state.json` before work begins. After the final task in `### Phase N`, run `bash scripts/phase-status.sh "Phase N"` (soft) → `bash scripts/check-traceability.sh "Phase N"` → `bash scripts/check-phase-build.sh` (Build, Lint, optional Typecheck) → `bash scripts/check-phase-tests.sh`. Do not advance after a failed gate. Follow the SPEC Commands contract. Traceability checks mapping syntax only; a skip or valid mapping is not evidence. Confirm the declared suite exercised the mapped behavior: boundary mocks are fine, tautological assertions are not.

**2-tier verification:** The task-level Verify step (see The Increment Cycle below) is **lightweight by design** — run only the test class for the current task (`./gradlew test --tests "<TestClass>"`) plus a debug build (`./gradlew assembleDebug`). This confirms the slice does not break anything without the cost of running the full suite on every commit. The **phase-exit gate** (above) is where the full traceability sweep + complete test suite runs. Do not run `check-traceability.sh` per-task — reserve it for phase boundaries.

> **Sizing note:** XS and S tasks (1–2 files, single function or component) should be **grouped** into a single M task in `plan.md` when they are sequential and touch the same file set. The per-task gate overhead on three XS tasks is higher than on one consolidated M task. See `planning-and-task-breakdown`'s Task Sizing Guidelines.

**`/teikk-build ultra` reuses this exact cycle as its atomic unit.** When a `### Wave N (parallel-safe)` batch runs, each task in the wave still goes through the identical RED → GREEN → REFACTOR → Verify → Commit cycle below — the only difference is it runs inside its own git worktree, concurrently with its wave siblings, instead of in the main session sequentially. Rule 2 ("Keep It Compilable") still applies per-worktree during the wave; the *whole-project* compilable guarantee is restored by the sequential merge-and-verify step after the wave, not during it. See `planning-and-task-breakdown` Step 5.5 and the `/teikk-build` command file for the full algorithm.

## The Increment Cycle

```
┌─────────────────────────────────────────────────────┐
│                                                     │
│   RED ──→ GREEN ──→ REFACTOR ──→ Verify ──┐         │
│    ▲                                      │         │
│    └────────── Commit ◄───────────────────┘         │
│                  │                                  │
│                  ▼                                  │
│              Next slice                             │
│                                                     │
└─────────────────────────────────────────────────────┘
```

For each slice — the test comes first, always. See `test-driven-development` for the full discipline:

1. **RED — write the failing test first.** Write the test for the behavior this slice adds, before any production code exists for it.
2. **Confirm it FAILS — run it and read the output.** This step is not optional and cannot be skipped, assumed, or reasoned about instead of executed. A test you never watched fail proves nothing: it may be asserting on the wrong thing, silently passing on the old behavior, or not running at all. Quote the failure line in your report. **If it passes on the first run, stop** — either the behavior already exists (the slice is done, delete the test or narrow it) or the test is wrong. Do not proceed to step 3 until you have seen a real failure for the right reason.
3. **GREEN — write the minimum code that makes it pass.** No extra abstractions, no adjacent improvements, no speculative branches. Instrument logging inline here per `observability-and-instrumentation`.
4. **REFACTOR — clean up with the test still green.** Optional but preferred: remove duplication, improve names, simplify. Re-run the test after every refactor; it must stay green. Behavior does not change in this step.
5. **Verify** — task-level lightweight verification (run task test class + `assembleDebug`).
6. **Commit** — save your progress with a descriptive message (see `git-workflow-and-versioning` for atomic commit guidance).
7. **Move to the next slice** — carry forward, don't restart.

**Rationalization guard:** "I'll write the test after, it's faster" produces a test shaped to the code you already wrote — it passes because it mirrors your implementation, including its bugs. The RED step is what makes the test an independent check instead of a transcript.

## Slicing Strategies

### Vertical Slices (Preferred)

Build one complete path through the stack:

```
Slice 1: Create a task (DB + API + basic UI)
    → Tests pass, user can create a task via the UI

Slice 2: List tasks (query + API + UI)
    → Tests pass, user can see their tasks

Slice 3: Edit a task (update + API + UI)
    → Tests pass, user can modify tasks

Slice 4: Delete a task (delete + API + UI + confirmation)
    → Tests pass, full CRUD complete
```

Each slice delivers working end-to-end functionality.

### Contract-First Slicing

When backend and frontend need to develop in parallel:

```
Slice 0: Define the API contract (types, interfaces, OpenAPI spec)
Slice 1a: Implement backend against the contract + API tests
Slice 1b: Implement frontend against mock data matching the contract
Slice 2: Integrate and test end-to-end
```

### Risk-First Slicing

Tackle the riskiest or most uncertain piece first:

```
Slice 1: Prove the WebSocket connection works (highest risk)
Slice 2: Build real-time task updates on the proven connection
Slice 3: Add offline support and reconnection
```

If Slice 1 fails, you discover it before investing in Slices 2 and 3.

## Implementation Rules

### Rule 0: Simplicity First

Before writing any code, ask: "What is the simplest thing that could work?"

After writing code, review it against these checks:
- Can this be done in fewer lines?
- Are these abstractions earning their complexity?
- Would a staff engineer look at this and say "why didn't you just..."?
- Am I building for hypothetical future requirements, or the current task?

```
SIMPLICITY CHECK:
✗ Generic EventBus with middleware pipeline for one notification
✓ Simple function call

✗ Abstract factory pattern for two similar components
✓ Two straightforward components with shared utilities

✗ Config-driven form builder for three forms
✓ Three form components
```

Three similar lines of code is better than a premature abstraction. Implement the naive, obviously-correct version first. Optimize only after correctness is proven with tests.

### Rule 0.5: Scope Discipline

Touch only what the task requires.

Do NOT:
- "Clean up" code adjacent to your change
- Refactor imports in files you're not modifying
- Remove comments you don't fully understand
- Add features not in the spec because they "seem useful"
- Modernize syntax in files you're only reading

If you notice something worth improving outside your task scope, note it — don't fix it:

```
NOTICED BUT NOT TOUCHING:
- src/utils/format.ts has an unused import (unrelated to this task)
- The auth middleware could use better error messages (separate task)
→ Want me to create tasks for these?
```

### Rule 1: One Thing at a Time

Each increment changes one logical thing. Don't mix concerns:

**Bad:** One commit that adds a new component, refactors an existing one, and updates the build config.

**Good:** Three separate commits — one for each change.

### Rule 2: Keep It Compilable

After each increment, the project must build and existing tests must pass. Don't leave the codebase in a broken state between slices.

### Rule 3: Feature Flags for Incomplete Features

If a feature isn't ready for users but you need to merge increments:

```kotlin
// Feature flag for work-in-progress (Remote Config / BuildConfig)
val isTaskSharingEnabled = remoteConfig.getBoolean("feature_task_sharing")

if (isTaskSharingEnabled) {
  // New sharing UI
}
```

This lets you merge small increments to the main branch without exposing incomplete work.

### Rule 4: Safe Defaults

New code should default to safe, conservative behavior:

```kotlin
// Safe: disabled by default, opt-in with Kotlin default parameters
fun createTask(title: String, notify: Boolean = false) {
  // ...
}
```

### Rule 5: Rollback-Friendly

Each increment should be independently revertable:

- Additive changes (new files, new functions) are easy to revert
- Modifications to existing code should be minimal and focused
- Database migrations should have corresponding rollback migrations
- Avoid deleting something in one commit and replacing it in the same commit — separate them

## Working with Agents

When directing an agent to implement incrementally:

```
"Let's implement Task 3 from the plan.

Start with just the database schema change and the API endpoint.
Don't touch the UI yet — we'll do that in the next increment.

After implementing, run `./gradlew test` and `./gradlew assembleDebug` to verify
nothing is broken."
```

Be explicit about what's in scope and what's NOT in scope for each increment.

## Increment Checklist

After each increment, verify:

- [ ] The test was written first and observed failing before the code was written
- [ ] The test was written first and observed failing before the code was written
- [ ] The change does one thing and does it completely
- [ ] All existing tests still pass (`./gradlew test`)
- [ ] The build succeeds (`./gradlew assembleDebug`)
- [ ] Linting passes (`./gradlew lint`)
- [ ] The new functionality works as expected
- [ ] The change is committed with a descriptive message
- [ ] `.teikk/tasks/todo.md` reflects the new state — this task's checkbox flipped, `**Current task:**` pointer advanced

**Note:** Run each verification command after a change that could affect it. After a successful run, don't repeat the same command unless the code has changed since — re-running on unchanged code adds no information.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "I'll write the test right after the code" | The test then mirrors the implementation you already wrote, bugs included. Write it first. |
| "The test obviously fails, no need to run it" | Tests fail for the wrong reason all the time — typo'd import, wrong assertion, not collected by the runner. Run it and read the output. |
| "I'll write the test right after the code" | The test then mirrors the implementation you already wrote, bugs included. Write it first. |
| "The test obviously fails, no need to run it" | Tests fail for the wrong reason all the time — typo'd import, wrong assertion, not collected by the runner. Run it and read the output. |
| "I'll test it all at the end" | Bugs compound. A bug in Slice 1 makes Slices 2-5 wrong. Test each slice. |
| "It's faster to do it all at once" | It *feels* faster until something breaks and you can't find which of 500 changed lines caused it. |
| "These changes are too small to commit separately" | Small commits are free. Large commits hide bugs and make rollbacks painful. |
| "I'll add the feature flag later" | If the feature isn't complete, it shouldn't be user-visible. Add the flag now. |
| "This refactor is small enough to include" | Refactors mixed with features make both harder to review and debug. Separate them. |
| "Let me run the build command again just to be sure" | After a successful run, repeating the same command adds nothing unless the code has changed since. Run it again after subsequent edits, not as reassurance. |

## Red Flags

- Production code written before its test exists (RED skipped)
- A test written but never observed failing — "it would have failed" is not the RED step
- More than 100 lines of code written without running tests
- Multiple unrelated changes in a single increment
- "Let me just quickly add this too" scope expansion
- Skipping the test/verify step to move faster
- Build or tests broken between increments
- Large uncommitted changes accumulating
- Building abstractions before the third use case demands it
- Touching files outside the task scope "while I'm here"
- Creating new utility files for one-time operations
- Running the same build/test command twice in a row without any intervening code change
- Re-reading the entire `plan.md` at the start of a session instead of checking `todo.md`'s `**Current task:**` pointer first
- Starting a task without flipping its `todo.md` checkbox to `[~]`, or finishing one without flipping it to `[x]`
- **Code comments referencing task IDs, PR numbers, person names, or temporal context** (e.g., `PL-2 parked`, `Task 4`, `for now`). Comments explain *why*, not *when* or *who*. These references rot the moment context changes.
- **TODO comments without a problem description** (e.g., `// TODO: Task 4 — implement this`). A TODO must describe the problem, not reference a task. Correct form: `// TODO: add schema migration when db version bumps`.

## Verification

After completing all increments for a task:

- [ ] Each increment was individually tested and committed
- [ ] The full test suite passes
- [ ] The build is clean
- [ ] The feature works end-to-end as specified
- [ ] No uncommitted changes remain
