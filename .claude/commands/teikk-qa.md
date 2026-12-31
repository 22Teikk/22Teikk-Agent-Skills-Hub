---
description: Optional deep-QA pass (slow) — E2E journeys + exhaustive UI/UX testing. Not part of the core verify/TDD loop.
---

**Optional and slow — opt-in only.** `/teikk-qa` is a deep quality pass: E2E journey tests + exhaustive UI/UX testing. It runs only when the user invokes it, before a release when runtime is acceptable — both stages can take many minutes on real devices/emulators/simulators.

Run two stages in order; skip either when it does not apply, and state which you skipped and why.

## Stage 1 — E2E (if SPEC declares non-`none`)

Read `platform` and `e2e` from `.teikk/spec/PROJECT.yaml` (fall back to `.teikk/PROJECT.yaml`); use the SPEC (`.teikk/spec/SPEC.md`, fall back to `.teikk/SPEC.md`) for the `E2E:` flows and when PROJECT.yaml is absent. Follow `/teikk-e2e`: Android/Maestro → `android-e2e-maestro`; iOS/XCUITest → `swift-expert`; Flutter/integration_test → `flutter-e2e`. `none`, missing opt-in, mismatch or unavailable runner: report `NOT RUN` with reason. Run existing journeys only. Report AC, flow, command, build/device/OS and actual result.


## Stage 2 — UI/UX testing

Read and follow `ui-ux-tester`. Map each check to a connected tool and save evidence under `.teikk/qa/`: Android with `android-e2e-maestro`'s `references/android-runtime-evidence.md`, Flutter with `flutter-e2e`'s `references/flutter-runtime-evidence.md`. Discover available UI tools for the platform before choosing one; do not install tools as part of QA. Exercise the scoped flows on the actual surface. Record untested flows, runtime accessibility gaps and device limitations as `NOT RUN`. Report defects with evidence and fixes.

## Arguments

- No args — run both stages across all documented flows
- `e2e` — Stage 1 only
- `ux` — Stage 2 only
- A flow / feature name — scope both stages to that flow

## Report

Merge E2E results (`PASS`/`FAIL`/`NOT RUN`) and scoped UI/UX findings. Verdict: **blockers found** for a demonstrated blocker; **not verified** for missing required coverage; **ready** only when all required checks ran and passed.

Do not run during `/teikk-build` or the TDD loop — too slow. Pre-release gate, not inner-loop check.
