---
description: Set up Flutter foundation — DI, pubspec, environments, state management, logging, deterministic checks
---

Invoke the teikk-agents-skills:flutter-di-and-build skill.

Use at Flutter project start or when DI/build config is missing. Also read `observability-and-instrumentation` for logging and crash-reporting setup in the same foundation pass — plant the library named in `logging.library` from `.teikk/spec/PROJECT.yaml` (fall back to `.teikk/PROJECT.yaml`, then `talker` as the platform default). This is the library every `/teikk-build` task will use inline going forward, so get it right here. Reuse whatever the project already has for each deliverable.

Deliverables:
- State management from the SPEC (default BLoC/Cubit: `flutter_bloc` + `equatable`, `Bloc.observer` wired to the logger; Riverpod projects: `ProviderScope` at the root and no get_it) — see `flutter-state-bloc` / `flutter-state-riverpod`
- BLoC projects: get_it `setupLocator()` called before `runApp()`
- `--dart-define` environment config in a single `lib/main.dart`; per-flavor entry points only when native config differs per flavor
- `FlutterError.onError` and `PlatformDispatcher.instance.onError` routed to the logger (`flutter-error-handling`); a crash reporter only when the SPEC names one
- `go_router` only when the app has more than one screen (`flutter-navigation`)

After the scaffold builds, follow the `deterministic-checks-setup` skill for the actual Flutter targets, flavors and entry points. Mark the Phase 0 Foundation checkpoint passed in `.teikk/tasks/plan.md` only after the checks are proven and the other Foundation deliverables are complete.
