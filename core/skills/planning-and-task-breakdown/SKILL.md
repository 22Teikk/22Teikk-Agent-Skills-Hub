---
name: planning-and-task-breakdown
description: Breaks work into ordered tasks. Use when you have a spec or clear requirements and need to break work into implementable tasks. Use when a task feels too large to start, when you need to estimate scope, or when parallel work is possible.
version: 1.0.0
platform: generic
depends-on: [deterministic-checks-setup]
---

# Planning and Task Breakdown

## Overview

For parallel execution, use references/build-wave-execution.md.

Decompose work into small, verifiable tasks with explicit acceptance criteria. Good task breakdown is the difference between an agent that completes work reliably and one that produces a tangled mess. Every task should be small enough to implement, test, and verify in a single focused session.

## When to Use

- You have a spec and need to break it into implementable units
- A task feels too large or vague to start
- Work needs to be parallelized across multiple agents or sessions
- You need to communicate scope to a human
- The implementation order isn't obvious

**When NOT to use:** Single-file changes with obvious scope, or when the spec already contains well-defined tasks.

## The Planning Process

### Step 1: Enter Plan Mode

Before writing any code, operate in read-only mode:

- Read the spec and relevant codebase sections
- Identify existing patterns and conventions
- Map dependencies between components
- Note risks and unknowns
- **Read `.teikk/PARKING-LOT.md` if it exists** and re-surface any deferred item whose revisit trigger is now met (see Step 6.5)

**Do NOT write code during planning.** The output is a plan document, not implementation.

**Delegate the codebase read itself, not just the research.** "Read relevant codebase sections" on anything larger than a handful of known files is heavy reading — exactly the case `context-engineering`'s digest pattern covers. Spawn the host read-only search agent (OMP `scout`, Claude Code `Explore`) to map existing patterns, conventions, and dependencies, and keep only its digest (`<=10` `path:line` bullets + a pattern paragraph + gaps). You need the shape of the codebase to plan; you do not need its contents in your context while you write the plan. Read files directly only when you already know which two or three they are.

#### Research — auto-triggered inline when reading unfamiliar code

While Step 1 reads the codebase to map existing patterns, the planner may find libraries, build plugins, or framework patterns it cannot evaluate from memory (or whose memory is stale). Spawn the host read-only search agent (OMP `scout`, Claude Code `Explore`) (Pattern 5 — see references/orchestration-patterns.md) to verify before committing the plan to a stack assumption that turns out to be outdated.

**Auto-trigger:** fire when ANY of these is true while reading the codebase:
- A library, plugin, or framework named in the existing code is unfamiliar to the planner
- A dependency was last verified >12 months ago, OR the planner is unsure about its current maintenance status / latest stable version
- A code path uses an API marked with version availability (`@available(iOS 17, *)`, `@SinceKotlin`, `@RequiresApi`) and the planner doesn't know the version compatibility shape
- A task would otherwise write "use the standard X approach" without knowing whether X is still standard

**Skip when:** every dependency is already well-known and current. The cost of firing the search agent on every task is non-zero; fire only when the planner would otherwise guess.

**Output handling** — keep `plan.md` readable:
- Cite the source inline in the task's `**Files likely touched:**` block, OR in the task description, OR in a small "Verified libraries" appendix at the end of `plan.md` (≤10 lines)
- Never inline a long research output into `plan.md` — the plan is for execution, not research archive
- The digest that came back from the search agent does NOT live in `plan.md` — it lives in the agent's session context; only the citations and the resolved assumption land in the plan

**Do NOT skip dependency-version checks just because the codebase already uses the library.** "It's already in the project" doesn't mean "the current version is the one you'd recommend today." Verify.

#### Open Questions Gate (hard gate — check before proceeding)

Read the spec's `## Open Questions` section. This is a second checkpoint on top of the one `spec-driven-development` already runs at spec-writing time — specs get edited by hand, or a stale spec from a previous session may not have gone through that gate at all.

- Every line must be `- [x]` (resolved) or `- [~]` (explicitly deferred). If any line is still `- [ ]` (unresolved), **stop planning** and ask the user that question directly in this session, the same one-at-a-time format as `interview-me`/`spec-driven-development` — do not silently assume an answer or skip the item.
- Once the user answers, update the spec's `## Open Questions` line to `- [x] ... → [resolution]` (or `- [~] ... → deferred: [reason]` if they decline to decide) before generating any tasks derived from that decision.
- Only after every line is resolved or explicitly deferred does the plan proceed to Step 2.

This gate exists because a plan built on a silently-skipped open question produces tasks built on a guess — the same failure mode `interview-me` exists to prevent, just one phase later.

### Step 2: Identify the Dependency Graph

Map what depends on what:

```
Database schema
    │
    ├── API models/types
    │       │
    │       ├── API endpoints
    │       │       │
    │       │       └── Frontend API client
    │       │               │
    │       │               └── UI components
    │       │
    │       └── Validation logic
    │
    └── Seed data / migrations
```

Implementation order follows the dependency graph bottom-up: build foundations first.

### Step 3: Slice Vertically

Instead of building all the database, then all the API, then all the UI — build one complete feature path at a time.

Inspect the existing build, lint, type checking, tests, CI and platform tooling against the spec. For new projects, or if a required local check is missing or unproven for the targets in scope, add a blocking Phase 0 task after the scaffold to run the `deterministic-checks-setup` skill. Its runnable checkpoint proves Lint, Types, Compiler and Tests where applicable. Reuse proven checks; existing projects with no Foundation gaps can start with a feature slice. Add other Foundation work only when it blocks a slice. A missing remote is not a blocker for local checks.

**Bad (horizontal slicing):**
```
Task 1: Build entire database schema
Task 2: Build all API endpoints
Task 3: Build all UI components
Task 4: Connect everything
```

**Good (vertical slicing):**
```
Task 1: User can create an account (schema + API + UI for registration)
Task 2: User can log in (auth schema + API + UI for login)
Task 3: User can create a task (task schema + API + UI for creation)
Task 4: User can view task list (query + API + UI for list view)
```

Each vertical slice delivers working, testable functionality.

### Step 4: Write Tasks

Every task detail block is an H2 heading exactly matching `## Task N: <title>`, regardless of phase. Phases are H3 context only; never nest a task heading below H2.

Each task follows this structure:

```markdown
## Task N: [Short descriptive title]

**Description:** One paragraph explaining what this task accomplishes.

**Acceptance criteria → behavioral test (each AC names the test that proves it):**
- [ ] [Specific, testable condition] → `FeatureTest.method` — [unit | integration | e2e flow]
- [ ] [Specific, testable condition] → `OtherTest.method` — [level]

  Mapping syntax alone does not prove behavior. Run the relevant test. Use the project's actual data layer for persistence ACs; a mock repository cannot prove persistence. Boundary mocks are valid when the asserted behavior runs; tautologies, boilerplate and label-only tests are not.

**Verification:**
- [ ] Tests pass: `./gradlew test --tests "FeatureTestClass"`
- [ ] Build succeeds: `./gradlew assembleDebug`
- [ ] Manual check: [description of what to verify]

**Dependencies:** [Task numbers this depends on, or "None"]

**Files likely touched:**
- `src/path/to/file.ts`
- `tests/path/to/test.ts`

**Estimated scope:** [Small: 1-2 files | Medium: 3-5 files | Large: 5+ files]

**Parallel-safe:** [yes | no] — `yes` only if this task has no unresolved `**Dependencies:**` beyond tasks that can complete in an earlier wave, AND its `**Files likely touched:**` set is not expected to overlap any sibling task's. Default to `no` when unsure — a false `yes` causes a merge-time conflict in `/teikk-build ultra`; a false `no` only costs a little parallelism, never correctness.
```

**AC quality checklist (mandatory before finalizing each AC):** Before marking any AC as written, run through these questions. Only surface a new AC if the question reveals a path that must be tested. Do not add ACs just because the question was asked. But you *must run through the list* — the quality of the build output depends on thinking through these paths at planning time, not discovering them mid-implementation.

```
Before finalizing each AC, ask:
- What happens on empty / null / zero input?
- What if the network or database call fails mid-operation?
- What if two operations run concurrently (duplicate submit, rapid navigation, rotation)?
- What is the retry or recovery path?
- Is there a race condition between the happy path and an error response?
```

Answers that reveal new behaviors → new ACs with test mapping. Answers that confirm no extra behavior is needed → no AC change, but the question was still asked.

### Step 5: Order and Checkpoint

Arrange tasks so that:

1. Dependencies are satisfied (build foundation first)
2. Each task leaves the system in a working state
3. Verification checkpoints occur after every 2-3 tasks
4. High-risk tasks are early (fail fast)

At each `### Phase N` exit, `/teikk-build` enforces: completion report (soft) → traceability (`check-traceability.sh`) → Build/Lint/optional Typecheck (`check-phase-build.sh`) → full Test suite (`check-phase-tests.sh`). The last three are hard gates; use the SPEC Commands contract.

**2-tier gate:** The verification steps inside each task are **lightweight** (run the task's test class + `assembleDebug`) — this confirms the slice compiles and its own tests pass without the overhead of running the full suite on every commit. The full traceability + build + test sweep runs **only at phase exit**. Do not put `check-traceability.sh` inside an individual task's Verification block.

**Sizing note:** XS and S tasks (1–2 files, single function or component) that are sequential and touch the same file set should be **merged into one M task** here. The per-task overhead (task-level gate + context switch) on three separate XS tasks exceeds the cost of one M task. A good sign to merge: the task titles all start with the same noun.

Add explicit checkpoints:

```markdown
## Checkpoint: After Tasks 1-3
- [ ] All ACs map to behavioral tests
- [ ] Build and lint commands pass
- [ ] Full test suite passes
- [ ] Core user flow works end-to-end
- [ ] Review with human before proceeding
```

#### Context budget

Estimate each phase's context pressure from files touched, likely file size, and test load. If a phase is likely to use more than roughly 65–70% of context, split it or mark it for `/teikk-build auto` so task workers keep the orchestrator context flat. This is an advisory heuristic, not model-specific token accounting.

### Step 5.5: Mark `Parallel-safe` and Group into Waves (for `/teikk-build ultra`)

While ordering tasks, set each task's `**Parallel-safe:**` field (Step 4 template). This is the only place independence is decided — `/teikk-build ultra` never infers it, it only reads what was written here.

1. Walk the dependency graph from Step 2. A task is a `Parallel-safe: yes` candidate only if every task it depends on is already `[x]` complete by the start of the wave being considered.
2. Among same-wave candidates, compare `**Files likely touched:**` lists pairwise. Any overlap (including a shared config/manifest/route-registration file — e.g. two tasks both editing `NavGraph.kt` or `AndroidManifest.xml`) demotes **both** tasks to `Parallel-safe: no` for that wave.
3. Group the surviving `yes` tasks of a wave under a `### Wave N (parallel-safe)` heading; everything else stays under its phase heading and runs sequentially. A wave is capped at 4 tasks — split larger independent batches into multiple waves.
4. Phase 0 Foundation tasks are never `Parallel-safe: yes` — they gate everything downstream by definition.

```markdown
### Phase 1: Core Features

### Wave 1 (parallel-safe)
- [ ] Task 3: User profile screen — Parallel-safe: yes
- [ ] Task 4: Settings screen — Parallel-safe: yes
- [ ] Task 5: Notifications screen — Parallel-safe: yes

- [ ] Task 6: Task creation (depends on Task 3's shared UserSession type) — Parallel-safe: no
```

If no two tasks in a plan are independent, there are no waves — `/teikk-build ultra` then behaves identically to `/teikk-build auto` for that plan, one task at a time.

### Step 6: Write the Task Index (`.teikk/tasks/todo.md`) — O(1) resume lookup

Long features outlive a single context window. When context is cleared or a new session starts, the agent should never have to re-read the entire `plan.md` to figure out where it left off. `todo.md` exists solely to make that lookup O(1): one small file, one line per task, a single pointer to what's active.

**This is a separate artifact from `plan.md`.** `plan.md` holds the full detail (description, ACs, verification steps, files) — write it once and rarely re-read it in full. `todo.md` holds only status — read it every time a session needs to resume.

**Format (exact — `/teikk-build` parses this mechanically):**

```markdown
# Task Index

**Current task:** Task 3 — in_progress
**Last updated:** 2026-07-17T10:00:00+07:00

## Phase 0: Foundation
- [x] Task 0: DI + build setup
- [x] Task 1: Observability setup

## Phase 1: Core Features
- [x] Task 2: User registration
- [~] Task 3: User login
- [ ] Task 4: Task creation

## Phase 2: Polish
- [ ] Task 5: Task list view
```

**Rules:**
- Task numbers and titles here must match the `## Task N: [title]` headings in `plan.md` exactly — this is the join key that lets a reader jump straight to the right section without scanning the file.
- Three checkbox states only: `[ ]` pending, `[~]` in progress (**at most one at a time in sequential mode** — see the Wave exception below), `[x]` done.
- The **`Current task:`** line at the top is the single source of truth for "what am I doing right now" — update it every time the `[~]` marker moves. A resuming session reads this one line first, not the checkbox list.
- Phase headings are machine-readable boundaries: `### Phase N:` starts a phase and the next `### Phase` or EOF ends it. The same phase name must appear in plan.md and todo.md; phase-exit scripts use this contract.

**Wave exception (`/teikk-build ultra` only):** while a `### Wave N (parallel-safe)` batch is running, **multiple** `[~]` lines are allowed simultaneously — one per task actively running in its own worktree — and `**Current task:**` becomes `**Current wave:** Wave N — M/K tasks in_progress`. This is the only mode where more than one `[~]` is valid; every other mode (including resume) keeps the one-`[~]`-at-a-time rule. Once every task in the wave flips to `[x]` (after its worktree is merged and verified), `**Current wave:**` reverts to a normal `**Current task:**` pointer at the next sequential or wave task.

**Who writes/updates it:**
- `planning-and-task-breakdown` (via `/teikk-planning`) creates it, fully unchecked, right after `plan.md`.
- `incremental-implementation` (via `/teikk-build`, `/teikk-build auto`, or `/teikk-build ultra`) is the only phase that flips checkboxes and moves the `Current task:`/`Current wave:` pointer — see that skill's "Resuming with the Task Index" section.

This keeps the expensive artifact (`plan.md`) write-once-read-rarely, and the cheap artifact (`todo.md`) read on every resume.

### Step 6.5: Parking Lot (`.teikk/PARKING-LOT.md`) — deferred work that must not be forgotten

Work gets deferred for legitimate reasons: out of scope for this phase, blocked on a decision, "nice to have later", noticed-but-not-touching. Without a single home, deferred items either bloat the active plan or vanish. The parking lot is that home — a single append-only file the planner writes to and re-reads.

**Format:**

```markdown
# Parking Lot

Deferred work — reviewed at the start of every /teikk-planning run.

| ID | Item | Why deferred | Raised | Revisit when |
|----|------|--------------|--------|--------------|
| PL-1 | Offline sync for tasks | Out of scope for MVP | 2026-07-17 | After auth ships |
| PL-2 | Dark mode | Nice-to-have | 2026-07-18 | Post-launch |
```

**Rules:**
- **Append-only** while a phase is in flight — never silently delete an item. When an item is finally picked up, move it into `plan.md` as a real task and mark its parking-lot row `→ Task N` (struck through or annotated), so the history of "we knew about this" survives.
- Each row states **why** it was deferred and a concrete **revisit-when** trigger — a deferral without a revisit condition is just forgetting with extra steps.
- The parking lot holds *deferred implementation work*, not open questions (those block the spec) and not bugs (those go to the tracker/`debugging-and-error-recovery`).

**Re-surface at planning time (mandatory):** at the **start of every `/teikk-planning` run**, before slicing new tasks, read `.teikk/PARKING-LOT.md` (if it exists) and check each item's revisit trigger against the current state. Any item whose trigger is now met is **surfaced to the user** as a candidate for this planning round — "PL-1 (offline sync) was deferred until auth shipped; auth is done — pull it into this plan?" This is what stops deferred work from silently rotting: every planning cycle actively re-examines the parking lot instead of waiting for someone to remember.

## Task Sizing Guidelines

| Size | Files | Scope | Example |
|------|-------|-------|---------|
| **XS** | 1 | Single function or config change | Add a validation rule |
| **S** | 1-2 | One component or endpoint | Add a new API endpoint |
| **M** | 3-5 | One feature slice | User registration flow |
| **L** | 5-8 | Multi-component feature | Search with filtering and pagination |
| **XL** | 8+ | **Too large — break it down further** | — |

If a task is L or larger, it should be broken into smaller tasks. An agent performs best on S and M tasks.

**When to break a task down further:**
- It would take more than one focused session (roughly 2+ hours of agent work)
- You cannot describe the acceptance criteria in 3 or fewer bullet points
- It touches two or more independent subsystems (e.g., auth and billing)
- You find yourself writing "and" in the task title (a sign it is two tasks)

## Plan Document Template

```markdown
# Implementation Plan: [Feature/Project Name]

## Overview
[One paragraph summary of what we're building]

## Architecture Decisions
- [Key decision 1 and rationale]
- [Key decision 2 and rationale]

## Task List

### Phase 0: Foundation (new project or blocking gap)
- [ ] Task 0: Establish the missing capability — name the dependent slice and runnable checkpoint
- [ ] Task 1: Set up or prove deterministic checks if needed — skill: `deterministic-checks-setup`

### Phase 1: Core Features
- [ ] Task 3: ...
- [ ] Task 4: ...

### Checkpoint: Core Features
- [ ] End-to-end flow works

### Phase 2: Polish
- [ ] Task 5: ...
- [ ] Task 6: ...

### Checkpoint: Complete
- [ ] All acceptance criteria met
- [ ] Ready for review

## Risks and Mitigations
| Risk | Impact | Mitigation |
|------|--------|------------|
| [Risk] | [High/Med/Low] | [Strategy] |

## Open Questions
- [Question needing human input]
```

If `.teikk/tasks/plan.md` already exists: when revising the same plan, edit it in place and keep the state of finished tasks. When it belongs to other or finished work, first run `bash scripts/archive-feature.sh <kebab-slug-of-the-old-plan> tasks`, which moves the old plan, todo and phase state to `.teikk/archive/`. `.teikk/` is gitignored, so if the script exits non-zero, stop and report it without writing.

Save this to `.teikk/tasks/plan.md`. Immediately after, write `.teikk/tasks/todo.md` per Step 6 above — every task title here must match a `## Task N:` heading in `plan.md`.

## Parallelization Opportunities

When multiple agents or sessions are available:

- **Safe to parallelize:** Independent feature slices, tests for already-implemented features, documentation
- **Must be sequential:** Database migrations, shared state changes, dependency chains
- **Needs coordination:** Features that share an API contract (define the contract first, then parallelize)

This section is guidance for *you*, the planner, when eyeballing a plan. `/teikk-build ultra` does not re-derive independence from this prose — it only trusts the machine-readable `**Parallel-safe:**` field and `### Wave N (parallel-safe)` grouping from Step 5.5. If you want `ultra` to actually run tasks concurrently, you must do Step 5.5 at plan time; skipping it means `ultra` degrades to the same one-task-at-a-time behavior as `auto`.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "I'll figure it out as I go" | That's how you end up with a tangled mess and rework. 10 minutes of planning saves hours. |
| "The tasks are obvious" | Write them down anyway. Explicit tasks surface hidden dependencies and forgotten edge cases. |
| "Planning is overhead" | Planning is the task. Implementation without a plan is just typing. |
| "I can hold it all in my head" | Context windows are finite. Written plans survive session boundaries and compaction. |

## Red Flags

- Starting implementation without a written task list
- Tasks that say "implement the feature" without acceptance criteria
- No verification steps in the plan
- All tasks are XL-sized
- No checkpoints between tasks
- Dependency order isn't considered
- Planning proceeds while the spec still has an unresolved (`- [ ]`) Open Question
- `todo.md` task titles drift out of sync with `plan.md` `## Task N:` headings (breaks the O(1) lookup — a resuming session can no longer jump straight to the right plan section)
- More than one `[~]` (in progress) marker in `todo.md` at a time outside an active Wave
- A task marked `Parallel-safe: yes` whose `**Files likely touched:**` overlaps a sibling wave task's files — this is the exact condition that produces an `ultra` merge conflict
- Marking a Foundation (Phase 0) task `Parallel-safe: yes`
- A wave with more than 4 tasks (split it)

## Verification

Before starting implementation, confirm:

- [ ] The spec's `## Open Questions` has no unresolved (`- [ ]`) lines — every one is `- [x]` or `- [~]`
- [ ] `.teikk/PARKING-LOT.md` was read (if present) and any item whose revisit trigger is now met was surfaced to the user
- [ ] Every task has acceptance criteria
- [ ] Every task has a verification step
- [ ] Task dependencies are identified and ordered correctly
- [ ] No task touches more than ~5 files
- [ ] Checkpoints exist between major phases
- [ ] `.teikk/tasks/todo.md` exists, one line per task, titles matching `plan.md` headings exactly, all unchecked (`[ ]`) except any inherited in-progress state
- [ ] The human has reviewed and approved the plan
- [ ] Every task has an explicit `**Parallel-safe:**` field (`yes` or `no`) — required even if the answer is `no` for every task
- [ ] Every `Wave N (parallel-safe)` group has ≤4 tasks with non-overlapping `**Files likely touched:**` lists and no Phase 0 task inside it
