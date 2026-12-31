# Workflow — which command when

The full lifecycle map: what each of the 24 commands does and when to reach for it. For copy-paste prompt templates per phase, see [prompting-guide.md](prompting-guide.md).

```
DEFINE ──▶ PLAN ──▶ BUILD ──▶ VERIFY ──▶ REVIEW ──▶ SHIP
                                 └▶ QA (optional, slow): /teikk-qa
```

`VERIFY` is the fast TDD loop (`/teikk-test`). E2E and UI/UX testing are **optional** and slow — they live in `/teikk-qa`, run deliberately before a release, never inside the inner loop.

---

## Typical new feature

```
/teikk-map-code-base ← existing/legacy project? reverse-engineer .teikk/spec/ from the code, then skip to /teikk-planning
/teikk-interview     ← ask unclear? skip if you know what you want
/teikk-idea          ← exploring options? skip if direction is clear
/teikk-spec          ← lock WHAT + platform (Android/iOS/Flutter) + stack + arch + observability + E2E opt-in
/teikk-planning      ← reuse the stack; plan a foundation only for blocking gaps
/teikk-build         ← one task at a time
/teikk-build auto    ← approve plan once, agent runs all tasks
/teikk-build ultra   ← parallelize declared independent waves when supported
/teikk-test          ← VERIFY: TDD unit + Compose/XCTest/widget tests (fast, core loop)
/teikk-review        ← before merge
/teikk-ship          ← go/no-go + store readiness

── optional, slow — run before a release, not in the TDD loop ──
/teikk-qa            ← deep-QA pass: E2E journeys + exhaustive UI/UX testing
/teikk-e2e           ← E2E only: Maestro (Android) | XCUITest (iOS) | integration_test (Flutter)
/teikk-ux-test       ← UI/UX only: exhaustive flow testing + defect report

── bounded work; behavior depends on the harness ──
/teikk-quick-implement  ← see the OMP and portable paths below
```

**Next feature on the same project:** `/teikk-spec` moves the previous spec, plan and todo to `.teikk/archive/<date>-<slug>/` and inherits the recorded stack, architecture and commands. It asks only about what the new feature changes.

## Setup & specialists

| Command | When |
|---------|------|
| `/teikk-map-code-base` | Existing/legacy project — reverse-engineer `.teikk/spec/` from the code (skip hand-writing a spec) |
| `/teikk-android-setup` | New Android project — Hilt, Version Catalog, Gradle |
| `/teikk-ios-setup` | New iOS project — SPM, SwiftLint, logging, Crashlytics |
| `/teikk-flutter-setup` | New Flutter project — DI, environments, BLoC/Riverpod, logging, deterministic checks |
| `/teikk-observability` | Retrofit logging/analytics/perf traces onto existing code, or scope beyond one task (routine logging is now inline in `/teikk-build`) |
| `/teikk-ci` | Run the verified local checks on PRs/MRs and require them for merge |
| `/teikk-docs` | ADRs, README updates |
| `/teikk-code-simplify` | Code works but too complex |
| `/teikk-androidperf` | Startup / jank audit (Android) |

---

## All commands (24)

| Phase | Command |
|-------|---------|
| Define | `/teikk-interview`, `/teikk-idea`, `/teikk-spec`, `/teikk-map-code-base` |
| Plan | `/teikk-planning` |
| Build | `/teikk-build`, `/teikk-android-setup`, `/teikk-ios-setup`, `/teikk-flutter-setup`, `/teikk-observability` |
| Verify | `/teikk-test` |
| Review | `/teikk-review`, `/teikk-code-simplify` |
| Ship | `/teikk-ship`, `/teikk-ci`, `/teikk-docs` |
| QA _(optional, slow)_ | `/teikk-qa`, `/teikk-e2e`, `/teikk-ux-test` |
| Audit | `/teikk-androidperf`, `/teikk-flutterperf` |
| Diagnostics | `/teikk-doctor`, `/teikk-machine-audit` (Claude only) |
| End-to-end | `/teikk-quick-implement` |

Your project receives `core/` plus the pack matching `PROJECT.yaml`'s `platform:`. Commands are entry points; agents also auto-match skills by intent (see [AGENTS.md](../AGENTS.md)).

## Foundation checks

Before the first feature slice, prove lint, types, compilation and behavioral tests where applicable. The mobile setup commands and the Phase 0 task in `/teikk-build` use `deterministic-checks-setup`; existing projects reuse proven checks. Declare the commands in `.teikk/spec/SPEC.md`. Run focused checks per task and the declared suite at phase exit. Local Foundation does not wait for a remote: use `/teikk-ci` when available to enforce the same checks on PRs/MRs.

---

## Test Traceability — AC → Test Mapping

During planning, map each acceptance criterion (AC) to a behavioral test. The traceability script checks mapping syntax only; a named test must still exist and run to provide evidence. Boundary mocks are fine when the test exercises the actual behavior. Boilerplate, assertions that only echo mocked values, and label-only checks do not count.

**Valid mappings:**
- ✓ `AC: Users can save → SaveViewModelTest.save_updatesDatabase (unit)`
- ✓ `AC: Total is calculated → TransactionDaoTest.insertAndSum (integration, Room in-memory)`
- ✓ `AC: Payment processes → E2E maestro flow (e2e)`

**Invalid mappings (caught as blockers at ship time):**
- ✗ `AC: UI shows data → ExampleInstrumentedTest` (boilerplate template, not behavioral)
- ✗ `AC: Button appears → mock repository returns true` (mock-only, not real implementation)
- ✗ `AC: User can login → assertVisible("Login Button")` (label-only, no value assertion)

**`.teikk/SHIP-REPORT.md`** records the observed evidence and AC verdicts: `PASS` for demonstrated behavior, `FAIL` for disproved behavior, `UNPROVEN` for insufficient evidence. `NOT RUN` describes a check, not an AC verdict. Any required AC at `FAIL` or `UNPROVEN` blocks production and demo. Production also requires independent adversarial evidence; see [release verdict rules](../references/ship-decision-template.md).

---

## QA — optional, slow, opt-in

E2E and UI/UX testing are pulled **out of the core verify loop** because they can run for minutes on a device/emulator. Run them deliberately before a release via `/teikk-qa` (or the two commands individually):

- `/teikk-qa` — runs opted-in, platform-matched E2E and scoped UI/UX checks. Args: `e2e` | `ux` | a flow name. A mismatch or unavailable runner is `NOT RUN`; missing required coverage means `not verified`, not `ready`.
- `/teikk-e2e` — Maestro YAML (Android), XCUITest Swift (iOS), `integration_test` Dart (Flutter). Reuses the project's runner; `all` runs existing flows only.
- `/teikk-ux-test` — UI/UX only, via the `ui-ux-tester` persona and available automation for the target. A screenshot alone does not prove screen-reader behavior.

E2E opt-in is declared in SPEC: `E2E: none` (default) | `E2E: Maestro` | `E2E: XCUITest` | `E2E: integration_test`. None of these run inside `/teikk-build` or `/teikk-test`.

Android Maestro skill: `packs/android/skills/android-e2e-maestro/SKILL.md` (installed only when PROJECT.yaml sets `platform: android`; lands flat at `skills/android-e2e-maestro/SKILL.md` in your project)

---

## End-to-end implementation

On **OMP**, `/teikk-quick-implement` handles one clear change inline, checks the affected behavior and callers, and reports what ran. It does not require a new SPEC or plan and does not automatically commit or ship. Use `/teikk-planning` or the high-risk workflow when the request is ambiguous or touches security, payments, migrations, destructive data operations or critical concurrency.

Other harnesses retain the portable build → test → review → ship path for a single scoped task. Use individual commands if you want to stop before ship.

---

← Back to [README](../README.md) · Related: [prompting-guide.md](prompting-guide.md) · [generated-files.md](generated-files.md)
