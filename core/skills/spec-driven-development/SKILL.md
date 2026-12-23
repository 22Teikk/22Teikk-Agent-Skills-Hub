---
name: spec-driven-development
description: Creates specs before coding. Use when starting a new project, feature, or significant change and no specification exists yet. Use when requirements are unclear, ambiguous, or only exist as a vague idea.
version: 1.0.0
platform: generic
depends-on: [deterministic-checks-setup, documentation-and-adrs]
---

# Spec-Driven Development

## Overview

Supporting references: references/paths.md, references/spec-quickstart-template.md, references/spec-workflow-template.md.

Write a structured specification before writing any code. The spec is the shared source of truth between you and the human engineer — it defines what we're building, why, and how we'll know it's done. Code without a spec is guessing.

## When to Use

- Starting a new project or feature
- Requirements are ambiguous or incomplete
- The change touches multiple files or modules
- You're about to make an architectural decision
- The task would take more than 30 minutes to implement

**When NOT to use:** Single-line fixes, typo corrections, or changes where requirements are unambiguous and self-contained.

## The Gated Workflow

Spec-driven development has four phases. Do not advance to the next phase until the current one is validated.

```
SPECIFY ──→ PLAN ──→ TASKS ──→ IMPLEMENT
   │          │        │          │
   ▼          ▼        ▼          ▼
 Human      Human    Human      Human
 reviews    reviews  reviews    reviews
```

### Phase 1: Specify

#### Existing project — archive, then inherit

Check `.teikk/spec/` before writing. A spec holds project-level sections that rarely change (Tech Stack, Architecture, Observability, Commands, Project Structure, Code Style, Boundaries) and feature-level ones (Source Request, Objective, Testing Strategy, Success Criteria, Open Questions).

- **A SPEC.md exists and the request is a different feature:** read it, then run `bash scripts/archive-feature.sh <kebab-slug-of-the-old-feature>`. It moves the old REQUEST, SPEC, plan, todo, phase state and ship report to `.teikk/archive/<date>-<slug>/`. `.teikk/` is gitignored, so the archive is the only copy; if the script exits non-zero, stop and report it without writing any spec file.
- **The request revises or extends the active spec:** edit SPEC.md in place and append the request to REQUEST.md under a dated heading. No archive.
- **Project-level sections are inherited, not re-asked.** Carry them over from the previous SPEC, `PROJECT.yaml` and `PROJECT-MAP.md` (written by `/teikk-map-code-base`). Compare the recorded stack and commands with the build manifest and correct what has drifted, so a stale value is not copied from spec to spec. Ask only about what this feature changes or the manifest contradicts, and state what was inherited in one line so the human can veto it.

After that check and before any interpretation, write the user's raw request verbatim to `.teikk/spec/REQUEST.md`. Do not summarize, clean up, or add assumptions. Include a `## Source Request` section in SPEC.md quoting that artifact verbatim, then run `bash scripts/check-request-overlap.sh`; it must pass before the spec is saved.

Start with a high-level vision. Ask the human clarifying questions until requirements are concrete.

**Surface assumptions for anything not yet recorded.** Before writing any spec content, list what you're assuming (on an existing project, only what the inherited sections do not cover):

```
ASSUMPTIONS I'M MAKING:
1. This is a native Android application (not hybrid/cross-platform)
2. Target SDK is Android 14 (API 34) with minimum SDK 24 (Android 7.0)
3. Programming language is Kotlin using Jetpack Compose (not Java/XML views)
4. Local storage is Room database and EncryptedSharedPreferences
→ Correct me now or I'll proceed with these.
```

Don't silently fill in ambiguous requirements. The spec's entire purpose is to surface misunderstandings *before* code gets written — assumptions are the most dangerous form of misunderstanding.

#### Architecture gate — new projects (do this before Area 3)

Architecture is the one decision that's expensive to reverse once code exists. For a **new project — or any feature with no established architecture to inherit** — do **not** pick a pattern silently. Stop and present the human a short decision menu, then wait for an explicit choice:

- 2–3 viable architectures, each with a one-line trade-off (complexity vs. testability vs. speed-to-ship)
- Your **recommended** option, marked, with *why* it fits this project's size, team, and constraints
- Adapt the options to the platform (Android/iOS/Flutter/web); the example below is Android

```
ARCHITECTURE — pick one before I write the spec:

A. MVVM + Clean Architecture (domain / data / ui layers, use cases)   ← RECOMMENDED
   Why: testable, scales to a multi-screen app, matches the Hilt + Compose defaults.
   Cost: more boilerplate up front (use-case + repository layers).

B. MVVM (ViewModel + Repository, no use-case layer)
   Lighter; good for a small / CRUD app. Can grow into Clean later.

C. MVI (unidirectional state + reducer)
   Best when screens have complex state; steeper learning curve.

→ Reply A / B / C (or describe your own). I will NOT write the Architecture
  section (or any code) until you confirm.
```

Only after the human confirms do you write Area 3. Record **both the chosen option and the rejected alternatives** so the decision is traceable — this feeds the plan's `## Architecture Decisions`, any ADR (`.teikk/adr/`), and a one-line entry in `.teikk/DECISIONS.md` (see `documentation-and-adrs` — this is a significant, hard-to-reverse decision, so it belongs in the log). If the project already has an architecture (existing codebase, project rules, or a parent SPEC), skip the menu and inherit it — but state which one you inherited so the human can veto.

#### Research — auto-triggered inline (not a separate phase)

When drafting the spec, the agent may hit moments where it doesn't have enough authoritative information to commit to a tech choice, architecture option, or domain handling. Instead of asking the user immediately (pushes research cost onto them) or guessing (locks in outdated patterns), spawn a host read-only search agent (OMP `scout`, Claude Code `Explore`) to read official docs and return a tight digest.

**Auto-trigger conditions** — fire this when ANY of these is true:
- A major tech choice is unfamiliar or hasn't been touched by this repo in >12 months (e.g. user named a library/version you're not 100% sure about)
- The `Domain:` is `finance`, `health`, or `auth` (high-stakes — silent bugs are expensive; pair with references/domain-guardrails.md)
- The architecture menu offers >1 viable option whose trade-offs aren't obvious from the spec context (e.g. Hilt vs Koin, MVVM + Clean vs MVI, Compose vs XML)
- The user names a specific library/version that the agent's training data may have stale info on

**When NOT to fire** — skip research when:
- The user has an existing codebase whose patterns are inherited (the spec defers to existing code, doesn't pick new patterns)
- The choice is local-scope (one function's logic, no library decision)
- The spec is a small bug fix or refactor with no architectural choice to research
- The same question has already been researched in this session (don't re-fetch what you have)

**Mechanism** — same as Pattern 5 (`Research isolation`) in references/orchestration-patterns.md:
- Spawn the read-only search agent (no write/edit tools; a small, cheap model is enough) with a focused prompt: "Fetch official docs for X. Return: (1) recommended pattern for our use case, (2) known pitfalls / edge cases, (3) one URL per claim."
- The main agent reads the digest, folds citations into the relevant spec section (Tech Stack, Architecture, or Boundaries — not a separate "Research Notes" appendix that bloats the file), and only then asks the user the next decision question with evidence in hand.
- Research never replaces the user-facing decision — it only arms the agent to ask better questions and anchor the spec in current best practice.
- The search agent is cheap by design; one focused call per decision-point is fine, but **do not fan out multiple search agents in parallel for the same spec** — the digests get out of sync.

**Cite in the spec body, not in a side appendix.** A citation in a "Research Notes" section that nobody reads is documentation theater. The citation belongs next to the decision it supports — e.g. under Tech Stack, after naming Hilt: `(https://developer.android.com/training/dependency-injection/hilt-android, fetched 2026-07-XX)`. Future readers see the source where they need it.

**Write a spec document covering these nine core areas:**

1. **Objective** — What are we building and why? Who is the user? What does success look like? **Declare the `Domain:`** (e.g. finance, health, auth, generic) — this drives the domain guardrails loaded at review/ship time (references/domain-guardrails.md). If the app handles a value that must never be silently wrong (money, dose, coordinate, token expiry), naming the domain here is what makes the review catch it.

2. **Tech Stack** — Language, framework, key libraries with versions. For Android: Kotlin vs Java, Compose vs XML, min/target SDK.

3. **Architecture** — Layers, modules, DI, state, navigation, build variants and CI. Reuse the existing stack; justify scope-driven changes. **For a new project, record the option confirmed at the architecture gate.**

4. **Observability** — Existing logging, crash reporting, analytics and tracing relevant to this scope. Specify only missing capabilities required to verify or operate the change.

5. **Commands** — Declare full, non-interactive `Build:`, `Lint:`, and `Test:` commands runnable from the repo root (include any subdirectory change). Add `Typecheck:` only for a separate checker; otherwise name the command that already checks types, or explain why static typing does not apply. Use `Build: N/A — <reason>` only when no compile/build step applies. In a new repo, Foundation finalizes and proves the actual commands with the `deterministic-checks-setup` skill; a proposed command is not evidence.
   ```
   Build: ./gradlew :app:assembleDebug
   Test: ./gradlew :app:testDebugUnitTest
   Lint: ./gradlew :app:lintDebug
   ```
   Optionally add `Test (scoped): ./gradlew :<module>:test<Variant>UnitTest --tests '<Class>'` for a fast per-task loop (a template, not a gate; phase exit always runs full `Test:`).

6. **Project Structure** — Where source code lives, where tests go, where docs belong.
   ```
   app/src/main/  → Application source code
   app/src/test/  → Local unit tests
   app/src/androidTest/ → Instrumentation UI tests
   ```

7. **Code Style** — One real code snippet showing your style beats three paragraphs describing it. Include naming conventions, formatting rules, and examples of good output.

8. **Testing Strategy** — What framework, where tests live, coverage expectations, which test levels for which concerns. **Include a Traceability Matrix:** every acceptance criterion maps to ≥1 *behavioral* test (executes real logic or real infrastructure and asserts a value — not a mock returning the expected value, not a boilerplate template, not a label-only check). An AC with no behavioral test is **not done** — this is a hard gate at `/teikk-ship`, not a soft checklist. There is no "PARTIAL counts as pass".

9. **Boundaries** — Three-tier system:
   - **Always do:** Run tests before commits, follow naming conventions, validate inputs
   - **Ask first:** Database schema changes, adding dependencies, changing CI config
   - **Never do:** Commit secrets, edit vendor directories, remove failing tests without approval

### Output Location

All Specify-phase artifacts (`SPEC.md`, `PROJECT.yaml`, `QUICKSTART.md`, `WORKFLOW.md`) are saved under **`.teikk/spec/`** — a single, dedicated folder for the phase, not scattered loose in `.teikk/`. Other phases keep their own folders/files at the `.teikk/` root (`tasks/`, `DOCTOR.md`, `SHIP-REPORT.md`, `DECISIONS.md`) — those are not spec artifacts and do not move.

**Backward compatibility:** older projects may have `.teikk/SPEC.md` at the `.teikk/` root (pre-folder layout). Every command that reads the spec checks `.teikk/spec/SPEC.md` first and falls back to `.teikk/SPEC.md` if the folder path doesn't exist — no manual migration required. New specs always write to `.teikk/spec/`.

**Previous features:** `scripts/archive-feature.sh` moves a replaced feature's REQUEST, SPEC, plan, todo, phase state and ship report to `.teikk/archive/<date>-<slug>/`. `PROJECT.yaml`, `PROJECT-MAP.md`, `QUICKSTART.md` and `WORKFLOW.md` stay in `.teikk/spec/`.

**Spec template:**

```markdown
# Spec: [Project/Feature Name]

## Source Request
[Verbatim contents of `.teikk/spec/REQUEST.md` — do not summarize.]

## Objective
[What we're building and why. User stories or acceptance criteria.]
Domain: [finance | health | auth | generic — drives references/domain-guardrails.md]

## Tech Stack
[Framework, language, key dependencies with versions]

## Architecture
[Layers, modules, DI, state, navigation, build variants, CI, data flow]
[New project: the option the human confirmed at the architecture gate + a one-line note on the alternatives that were rejected and why. Existing project: the inherited architecture, named.]

## Observability
[Existing tools and scope-specific evidence — no PII in logs]

## Commands
[Build:, Lint:, Test:, and Typecheck: if separate — full repo-root commands and target scope. Optional: `Test (scoped): <single-class command>` for the per-task loop]

## Project Structure
[Directory layout with descriptions]

## Code Style
[Example snippet + key conventions]

### Comment Convention (non-negotiable)
Code comments explain **why**, never **what** or **task context**:

```
// ✅ DO:   // exportSchema=false — no migration path planned for this release
// ❌ DON'T: // exportSchema=false (PL-2 parked, no migrations in scope)
// ❌ DON'T: // Repository mapping added in Task 4 — revisit later
```

TODO comments describe the problem to solve, not a task reference:
```
// ✅ DO:   // TODO: add schema migration when db version bumps
// ❌ DON'T: // TODO: Task 4 — implement this
```

Comments containing task IDs, PR numbers, person names, or temporal references (`for now`, `currently`, `PL-2 parked`) must be removed before merging. They rot the moment context changes.

## Testing Strategy
[Framework, test locations, coverage requirements, test levels]
[E2E: none | Maestro — list critical flows and acceptance criteria each flow proves]

### Traceability Matrix (every AC → ≥1 behavioral test)
| Acceptance criterion | Behavioral test (class/method or flow) | Level | Proven? |
|----------------------|----------------------------------------|-------|---------|
| AC1: [...] | `FooDaoTest.insertThenSum` (Room in-memory) | integration | ☐ |
| AC2: [...] | `EditTxnViewModelTest.edit_updatesTotal` | unit | ☐ |
[Mock-only, boilerplate, or label-only entries do NOT satisfy an AC. Unproven AC = NO-GO at ship.]

## Boundaries
- Always: [...]
- Ask first: [...]
- Never: [...]

## Success Criteria
[How we'll know this is done — specific, testable conditions]

## Open Questions
[Anything unresolved that needs human input — format: `- [ ] [question]` while unresolved, `- [x] [question] → [resolution]` once answered, `- [~] [question] → deferred: [reason]` if explicitly deferred]
```

### Open Questions Gate (hard gate — do not skip)

The `## Open Questions` section is not a place to park unresolved items and move on. It is a checklist the agent must clear **in this session**, the same way `interview-me` clears ambiguity before a spec exists — except here it runs *while drafting the spec*, question by question, as items surface.

**Rule:** Do not write the final `.teikk/spec/SPEC.md` (see Output Location below) while any Open Question is unresolved (`- [ ]`). For every unresolved item:

1. Ask it directly to the user, in the session, one at a time — same format as `interview-me`: state the question, attach your best guess, wait for a reaction.
2. On answer, mark it resolved: `- [x] [question] → [resolution]` and fold the resolution into the relevant spec section (Architecture, Testing Strategy, etc. — wherever it belongs).
3. If the user explicitly declines to decide now ("let's figure that out later," "not sure yet, move on"), mark it `- [~] [question] → deferred: [reason]`. A deferred item is allowed to ship in the spec — an unresolved (`- [ ]`) one is not.

**Before saving the spec, verify:** every line in `## Open Questions` is either `- [x]` (resolved) or `- [~]` (explicitly deferred). If any `- [ ]` line remains, you have not finished Phase 1 — keep asking, do not proceed to Phase 2 (Plan).

This gate also re-fires downstream: `planning-and-task-breakdown` re-checks this section before breaking the spec into tasks (see that skill's Verification), because a spec with silently-skipped open questions produces a plan built on guesses.

**Reframe instructions as success criteria.** When receiving vague requirements, translate them into concrete conditions:

```
REQUIREMENT: "Make the dashboard faster"

REFRAMED SUCCESS CRITERIA:
- Dashboard LCP < 2.5s on 4G connection
- Initial data load completes in < 500ms
- No layout shift during load (CLS < 0.1)
→ Are these the right targets?
```

This lets you loop, retry, and problem-solve toward a clear goal rather than guessing what "faster" means.

### Phase 2: Plan

With the validated spec, generate a technical implementation plan:

1. Identify the major components and their dependencies
2. Determine the implementation order (what must be built first)
3. Note risks and mitigation strategies
4. Identify what can be built in parallel vs. what must be sequential
5. Define verification checkpoints between phases

The plan should be reviewable: the human should be able to read it and say "yes, that's the right approach" or "no, change X."

### Phase 3: Tasks

Break the plan into discrete, implementable tasks:

- Each task should be completable in a single focused session
- Each task has explicit acceptance criteria
- Each task includes a verification step (test, build, manual check)
- Tasks are ordered by dependency, not by perceived importance
- No task should require changing more than ~5 files

**Task template:**
```markdown
- [ ] Task: [Description]
  - Acceptance: [What must be true when done]
  - Verify: [How to confirm — test command, build, manual check]
  - Files: [Which files will be touched]
```

### Phase 4: Implement

Execute tasks one at a time following `incremental-implementation` and `test-driven-development`. Use `context-engineering` to load the right spec sections and source files at each step rather than flooding the agent with the entire spec.

## Keeping the Spec Alive

The spec is a living document, not a one-time artifact:

- **Update when decisions change** — If you discover the data model needs to change, update the spec first, then implement.
- **Update when scope changes** — Features added or cut should be reflected in the spec.
- **Keep the spec with the work** — The installer gitignores `.teikk/`, so the spec is local unless the project un-ignores it. A replaced feature's spec, plan and todo stay readable in `.teikk/archive/`.
- **Reference the spec in PRs** — Link back to the spec section that each PR implements.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "This is simple, I don't need a spec" | Simple tasks don't need *long* specs, but they still need acceptance criteria. A two-line spec is fine. |
| "I'll write the spec after I code it" | That's documentation, not specification. The spec's value is in forcing clarity *before* code. |
| "The spec will slow us down" | A 15-minute spec prevents hours of rework. Waterfall in 15 minutes beats debugging in 15 hours. |
| "Requirements will change anyway" | That's why the spec is a living document. An outdated spec is still better than no spec. |
| "The user knows what they want" | Even clear requests have implicit assumptions. The spec surfaces those assumptions. |

## Red Flags

- Starting to write code without any written requirements
- Asking "should I just start building?" before clarifying what "done" means
- Implementing features not mentioned in any spec or task list
- Making architectural decisions without documenting them
- Picking an architecture for a new project without offering options and getting the human's confirmation
- Skipping the spec because "it's obvious what to build"
- Saving the spec while `## Open Questions` still has an unresolved (`- [ ]`) line

## Verification

Before proceeding to implementation, confirm:

- [ ] `.teikk/spec/REQUEST.md` contains the verbatim user request and SPEC.md has a matching `## Source Request` section (`check-request-overlap.sh` passes)
- [ ] The spec covers all nine core areas (including architecture and observability)
- [ ] For a new project: the human explicitly chose the architecture at the gate (not defaulted silently), and rejected alternatives are recorded
- [ ] The `Domain:` is declared, so domain guardrails load at review/ship
- [ ] Every acceptance criterion has ≥1 behavioral test in the Traceability Matrix (no mock-only/boilerplate/label-only entries)
- [ ] **Every `## Open Questions` line is `- [x]` (resolved in-session) or `- [~]` (explicitly deferred) — no `- [ ]` remains**
- [ ] A significant/hard-to-reverse decision (architecture choice, rejected alternatives) was logged to `.teikk/DECISIONS.md`
- [ ] The human has reviewed and approved the spec
- [ ] Success criteria are specific and testable
- [ ] Boundaries (Always/Ask First/Never) are defined
- [ ] On an existing project: the previous feature was archived (or the active spec revised in place), and project-level sections were inherited and checked against the build manifest instead of re-asked
- [ ] The spec is saved to `.teikk/spec/SPEC.md`
