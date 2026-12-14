---
name: deterministic-checks-setup
description: Set up and prove lint, type checking, compilation and behavioral tests before feature work. Use for Phase 0 Foundation, new scaffolds, or existing projects missing deterministic checks.
version: 1.0.0
platform: generic
---

# Deterministic Checks Setup

## Overview

Make each applicable capability executable before the first feature slice: Lint, Types, Compiler, Tests. One command may cover more than one capability. Local verification does not depend on CI or a remote.

## When to Use

- After the buildable scaffold in a new project's Foundation.
- Before feature work in an existing project if a required check is missing or unproven for the affected targets.
- After platform setup when running a mobile setup command on its own.

## Workflow

1. **Inventory.** Read `platform:` in `.teikk/spec/PROJECT.yaml` (legacy `.teikk/PROJECT.yaml`), the spec, and the repo's manifests, wrappers, lockfiles, linter/analyzer config, tests and workflows. Identify the actual modules, targets, variants, shared schemes or entry points that the spec commits to supporting. Reuse checks that already cover them. For an empty repo, scaffold the agreed stack before adding checks; for a partial setup, fill only the gaps.
2. **Configure.** Prefer the toolchain and test runner already present. Pin the toolchain and dependencies with the repo's existing mechanism. Add the smallest compatible linter or runner only when missing. Keep tests fast and independent of live services. If there are no behavioral tests, add one that asserts an existing Foundation behavior, such as environment config selecting the correct endpoint. If legacy lint debt prevents adoption, use a tool-supported, reviewable baseline of existing violations only; new violations must fail. Never disable checks or relax existing policy to get green.
3. **Declare.** In `.teikk/spec/SPEC.md` (use legacy `.teikk/SPEC.md` if it already exists), write one line per command in `## Commands`: `Build:`, `Lint:`, `Test:`, and `Typecheck:` only for a separate checker. For standalone setup with no spec, create the canonical file with `## Commands`; a Commands-only file is not a complete project spec. Use full, non-interactive commands runnable from the repo root. In a monorepo, put the working-directory change in the command or a committed repo script. Record target scope and which command covers each capability in prose. If there is no applicable compile/build step, use `Build: N/A — <reason>` with a concrete reason. If static typing truly does not apply, document why in prose and omit `Typecheck:`. Missing SDKs, broken builds and unconfigured checks are not N/A.
4. **Prove and record.** Run the verification below. Mark the Foundation check passed only after evidence exists. If a required check fails, cannot run, or runs zero behavioral tests, report `BLOCKED` with the exact command and reason. Do not open a dependent feature slice. Record scope, commands, and outcomes in the existing Foundation checkpoint when a plan exists; otherwise report them to the user.
5. **Wire CI when available.** Use `/teikk-ci` during Foundation when the remote and CI are available and configured for this project. CI invokes the same committed repo-native checks on a clean checkout, not a parser of local `.teikk/` files. Without CI, record local verification and remote enforcement separately; do not claim merge protection.

## Stack defaults

| Stack | Lint and types | Compiler and behavioral tests |
|---|---|---|
| Android | Use Android Lint, e.g. `./gradlew :app:lintDebug`; assembly does not run lint. Reuse detekt/ktlint only if already adopted. The Kotlin/Java compiler checks types in the selected scope. | Use the Gradle Wrapper with actual module/variant tasks, e.g. `./gradlew :app:assembleDebug` and `./gradlew :app:testDebugUnitTest`. Start with JVM unit tests; confirm test execution in the Gradle XML reports. [Android Lint](https://developer.android.com/studio/write/lint) · [Test CLI](https://developer.android.com/studio/test/command-line) |
| iOS | Reuse or configure SwiftLint in `.swiftlint.yml`; use `swiftlint lint --strict` or an existing blocking build integration, not both. If the blocking integration is the only lint entry point, expose a focused lint command so the spec does not run the build twice. Swift compilation checks types; do not change language mode just to set up checks. | Use `xcodebuild build` and `xcodebuild test` with the repo workspace/project, shared scheme and available simulator runtime. Discover the destination with `xcodebuild -showdestinations`; do not bake a local UDID into shared commands. Use runner output or the `.xcresult` to prove execution. For a standalone Swift package use `swift build` and `swift test`. [SwiftLint](https://github.com/realm/SwiftLint#setup) · [Xcode test results](https://developer.apple.com/documentation/xcode/running-tests-and-interpreting-results) · [SwiftPM](https://www.swift.org/getting-started/cli-swiftpm/) |
| Flutter | `flutter analyze` covers lint and types; keep the existing analyzer policy or start with SDK-compatible `flutter_lints`. | Use `flutter test` for unit/widget tests. Compile every supported app target, e.g. `flutter build apk --debug` and, on macOS, `flutter build ios --simulator`. Use the real entry point and environment config; pass `--flavor` only for a configured native flavor. [Flutter CLI](https://docs.flutter.dev/reference/flutter-cli) · [Dart analysis](https://dart.dev/tools/analysis) · [Flutter flavors](https://docs.flutter.dev/deployment/flavors) |
| Generic | Use the repo's linter. For TypeScript with transpile-only builds or Node type stripping, run a separate checker such as `tsc --noEmit` against the actual `tsconfig`. For Python reuse the existing tools, or start with `ruff check` and add type checking where annotation policy warrants it. | Run a real build where applicable and the stack's test runner, e.g. `node --test` or `pytest`. No fake build for interpreted projects; `compileall` checks Python bytecode compilation, not types. [TypeScript noEmit](https://www.typescriptlang.org/tsconfig/noEmit.html) · [Node type stripping](https://nodejs.org/api/typescript.html) · [pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html) |

## Verification

- On first setup or when coverage changes, introduce a minimal temporary violation per applicable capability in an isolated file or clean scratch checkout. Run the declared check; confirm it fails for that violation, not for an unrelated setup problem. For tests, observe a real behavioral assertion fail. Restore only the temporary changes and run green. If an analyzer covers lint and types, verify both independently without introducing both violations at once. Reuse established evidence for unchanged checks at the same scope.
- Run `bash scripts/check-phase-build.sh` and `bash scripts/check-phase-tests.sh` from the project root. Confirm native test results show at least one executed behavioral test, not just exit code 0. Record the command, target, result and test evidence. E2E, screenshots, benchmarks and release signing are not default Foundation checks.

## Common Rationalizations

| Claim | Reality |
|---|---|
| "The build passed, so types and lint passed." | A transpiler may erase types without checking; Android assembly does not run lint. Record what each command actually enforces. |
| "CI can catch it later." | CI reuses verified local commands. It does not establish that those commands catch defects. |

## Red Flags

- Empty or fully skipped suites; fake checks such as `true` or `echo`; swallowed exit codes.
- Checks covering only a different flavor, scheme, package or platform than the one being shipped.
- CI green on a skipped job, or a green pipeline that does not protect the merge target.
