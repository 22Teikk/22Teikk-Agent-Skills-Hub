---
description: Set up iOS foundation — SPM dependencies, SwiftLint, logging, Crashlytics
---

Read `swift-expert`.

Use at iOS project start or when project tooling is missing. Sets up the Phase 0 Foundation before any feature work. Read `observability-and-instrumentation` for logging hygiene; plant the library named in `logging.library` from `.teikk/spec/PROJECT.yaml` (fall back to `.teikk/PROJECT.yaml`, then `oslog` as the platform default) — this is the library every `/teikk-build` task will use inline going forward.

## Deliverables

**SPM dependencies** (add via Xcode or `Package.swift`):
- Firebase SDK (Crashlytics + Analytics)
- CocoaLumberjack, only if `logging.library` is `cocoalumberjack`

**Project configuration:**
- Crashlytics initialized in `@main` App entry point or `AppDelegate`
- Logging wrapper per `logging.library` that strips debug output in release builds (`#if DEBUG`) — `os_log`/`Logger` (default) or `CocoaLumberjack`
- `Info.plist` privacy strings for any required permissions declared upfront

After the scaffold builds, follow the `deterministic-checks-setup` skill for SwiftLint, compilation and behavioral tests. Mark the Phase 0 Foundation checkpoint passed in `.teikk/tasks/plan.md` only after the checks are proven and the other Foundation deliverables are complete.
