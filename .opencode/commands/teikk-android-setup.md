---
description: Set up Android foundation — Hilt, Gradle, Version Catalog, deterministic checks
---

Invoke the teikk-agents-skills:android-di-and-build skill.

Use at project start or when DI/build config is missing. Also read `observability-and-instrumentation` for Timber/Crashlytics setup in the same foundation pass — plant the library named in `logging.library` from `.teikk/spec/PROJECT.yaml` (fall back to `.teikk/PROJECT.yaml`, then `timber` as the platform default). This is the library every `/teikk-build` task will use inline going forward, so get it right here.

Deliverables:
- `@HiltAndroidApp`, Hilt modules, `@HiltViewModel` pattern
- Version Catalog for all dependencies (no hardcoded versions)

After the scaffold builds, follow the `deterministic-checks-setup` skill for the actual Android modules and variants. Mark the Phase 0 Foundation checkpoint passed in `.teikk/tasks/plan.md` only after the checks are proven and the other Foundation deliverables are complete.
