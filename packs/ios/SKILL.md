---
name: ios-pack
description: iOS platform pack — SwiftUI/UIKit, async/await concurrency, SwiftData, SPM, XCTest/XCUITest. Use when installing the iOS pack into a target project or routing work to the swift-expert persona.
version: 1.0.0
platform: ios
depends-on: []
---

# iOS Pack

Native iOS engineering skills for Swift 5.9+/6 apps built with SwiftUI and modern concurrency. Mirrors the Android pack (ui / data-and-concurrency / di-and-build / testing-and-benchmark) at the same depth, translated to Apple-idiomatic patterns instead of copy-pasted Kotlin.

## When to Use

- Use when installing iOS support into a target project (runs through `/teikk-ios-setup`).
- Use when routing a feature slice to a Swift-aware persona (see `swift-expert` below).
- Use when the project declares `platform: ios` in `.teikk/spec/PROJECT.yaml`.
- Not for Android, Flutter, or server-side Swift work.

## Skills in this Pack

| Skill | Purpose | Trigger |
|---|---|---|
| `ios-ui` | SwiftUI views, `@Observable` view models, `NavigationStack`, lists/grids, async view work via `.task`. | Building or modifying any SwiftUI screen, view modifier, or `@Observable` model. |
| `ios-data-and-concurrency` | async/await, `Task`/`TaskGroup`, actors, `AsyncSequence`/`AsyncStream`, SwiftData persistence, URLSession with `async let`, Codable. | Writing repositories, network layers, SwiftData models, or background work. |
| `ios-di-and-build` | Swift Package Manager layouts (Package.swift vs .xcodeproj), DI via initializer injection (no singletons), SwiftLint, build phases, code signing & schemes, CI via Xcode Cloud / GitHub Actions. | Adding SPM dependencies, configuring schemes, signing, or CI for an iOS app. |
| `ios-testing-and-benchmark` | XCTest with `async throws`, XCUITest UI flows, `XCTMetric` measurements, OS signposts for Instruments, in-memory SwiftData/URLSession stubs. | Writing unit/UI/perf tests or preventing regressions in startup/scroll. |

## Persona

- **swift-expert** (`swift-expert`) — senior Swift reviewer/implementer. Routes feature work into the four skills above. Invoke directly from `/teikk-build` when the slice is iOS-native.

## Interaction with `/teikk-ios-setup`

`/teikk-ios-setup` is the entry point for any iOS target project. It:

1. Confirms platform = iOS in `.teikk/spec/PROJECT.yaml`.
2. Reads the project layout (SPM-only vs Xcode project vs mixed) from `.teikk/spec/PROJECT.yaml`, the SPEC and `.teikk/spec/PROJECT-MAP.md`, and detects it only if they don't record it.
3. Installs this pack's 4 skills + the `swift-expert` persona into the host's skills and agents folders.
4. Pins SwiftLint and the Swift toolchain version in `Package.swift` / `.swift-version`.

If the user runs `/teikk-ios-setup` without first generating a spec, redirect them to `/teikk-spec` — iOS work still needs a SPEC.md (Architecture + Observability + 7 other sections, see core skill `spec-driven-development`).

## Pack Boundaries

- **Defaults:** the project's Swift version and deployment target (`@Observable` and SwiftData need iOS 17 or later); SwiftUI first (UIKit only when SwiftUI cannot express it); constructor injection over service locators; value types (`struct`) over classes unless identity is required.
- **Avoid:** Android patterns copied into Swift (`lateinit var`, `runBlocking`, `Dispatchers.Main`, `Flow`-only APIs), which have no Swift equivalent. Keep `DispatchQueue.main.sync` and `try!` out of shipped code, since one can deadlock and the other crashes on any error. Ask before adding cross-platform dependencies (Kotlin Multiplatform, Flutter) to a native iOS target.

## Cross-References

- Core (platform-neutral) skills: see `core/skills/` — every iOS feature still routes through `spec-driven-development`, `planning-and-task-breakdown`, `incremental-implementation`, `test-driven-development`, `code-review-and-quality`, `git-workflow-and-versioning`.
- Domain guardrails (money-as-Double, exact arithmetic, etc.): see `references/domain-guardrails.md`, alongside the `security-and-hardening` skill. Apply the Long-minor-units rule to SwiftData `Int64` columns, not just Room.
