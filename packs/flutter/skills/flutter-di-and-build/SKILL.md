---
name: flutter-di-and-build
description: Configures Flutter dependency injection and build environments. Use when registering services with get_it (registerSingleton/registerLazySingleton/registerFactory, setupLocator, constructor injection, test resets), editing pubspec.yaml, configuring --dart-define or --flavor environments, wiring build_runner codegen, or bundling assets. Riverpod projects use providers as their DI seam (flutter-state-riverpod). For CI use `deterministic-checks-setup` (`/teikk-ci`).
version: 1.0.0
platform: flutter
depends-on: [flutter-state-riverpod]
---

# Flutter Dependency Injection and Build Configuration

## Overview

Standardize the Dart/Flutter toolchain and the object graph the running app depends on: `pubspec.yaml` dependencies, get_it with constructor injection, `--dart-define` environments, `build_runner` codegen and asset bundling. CI is owned by `deterministic-checks-setup` (`/teikk-ci`).

The DI seam follows the project's state library:

- **BLoC projects (pack default)** — get_it holds services, repositories and SDK handles; `BlocProvider`/`RepositoryProvider` expose them to the widget tree.
- **Riverpod projects** — providers are the DI seam; do not add get_it (see `flutter-state-riverpod`).

Keep each dependency in exactly one container.

## When to Use

- Registering services, repositories, SDKs or platform wrappers; wiring `setupLocator()` before `runApp()`.
- Resetting or faking the object graph in tests.
- Adding, upgrading or removing dependencies in `pubspec.yaml`.
- Configuring `--dart-define` keys, flavors or per-flavor entry points.
- Setting up `build_runner` for `freezed`/`json_serializable`/`riverpod_generator`/`drift`.
- Configuring asset folders and fonts.

**Not for:** reactive state the UI watches (`flutter-state-bloc` / `flutter-state-riverpod`), CI workflows (`/teikk-ci`).

## Core Process

### 1. Dependency management with `pubspec.yaml`

- Keep the constraints the project's `pubspec.yaml` already declares, including its SDK bounds. Add packages with `flutter pub add <name>` (`--dev` for dev tools) so the current stable version is resolved.
- Test-only and codegen-only packages go in `dev_dependencies` so they do not ship.
- Use `dependency_overrides` only with a documented reason; prefer an upstream version bump.

```bash
flutter pub add get_it flutter_bloc equatable go_router dio freezed_annotation json_annotation drift talker talker_flutter
flutter pub add --dev flutter_lints build_runner freezed json_serializable drift_dev mocktail
# Riverpod variant (projects that declare flutter_riverpod), no get_it:
# flutter pub add flutter_riverpod riverpod_annotation
# flutter pub add --dev riverpod_generator
```

### 2. Register the object graph in get_it

Create one `setupLocator()` (typically `lib/di/locator.dart`) and call it in `main()` before `runApp()`, so the first frame can resolve its dependencies. Everything with a lifecycle (`Dio`, `AppDatabase`, repositories, `Talker`) is registered once instead of living in a module-scope `final` or `static` field.

```dart
// lib/di/locator.dart
final locator = GetIt.instance;

void setupLocator() {
  locator.registerLazySingleton<Talker>(() => TalkerFlutter.init());
  locator.registerLazySingleton<Dio>(() => buildDio(locator<Talker>()));
  locator.registerLazySingleton<AppDatabase>(() => AppDatabase(_openConnection()));
  locator.registerLazySingleton<OrderRepository>(
    () => OrderRepository(api: locator<Dio>(), db: locator<AppDatabase>()),
  );
  locator.registerFactory<Session>(() => Session());
}

// lib/main.dart
void main() {
  WidgetsFlutterBinding.ensureInitialized();
  setupLocator();
  runApp(const App());
}
```

- `registerLazySingleton` — one instance, created on first access. Default; keeps startup fast.
- `registerSingleton` — created immediately; only for objects that must exist before anything resolves them.
- `registerFactory` — a fresh instance per resolve, for short-lived stateful objects.
- Expose blocs with `BlocProvider`/`MultiBlocProvider` and repositories with `RepositoryProvider`, constructed from the locator at the composition root.

### 3. Prefer constructor injection over service location

A class that calls `GetIt.instance<Foo>()` internally cannot be built in a test without the full graph. Take dependencies through the constructor; keep `GetIt.instance` at the composition root and at widget boundaries.

```dart
// GOOD — dependencies are explicit; tests construct it directly.
class CheckoutService {
  CheckoutService({required this.api, required this.analytics});
  final ApiClient api;
  final AnalyticsService analytics;
}

// BAD — hidden dependency.
class CheckoutService {
  Future<void> placeOrder(Order order) =>
      GetIt.instance<ApiClient>().post('/orders', order);
}
```

Widgets receive a resolved dependency through their constructor or `context.read<T>()`; never call `GetIt.instance` inside `build`.

### 4. Reset the graph in tests

Constructor-injected classes need no locator in tests: `CheckoutService(api: fakeApi, analytics: noop)`. When a test boots code that resolves from the locator, start from a clean graph:

```dart
setUp(() async {
  await locator.reset();
  locator.registerLazySingleton<ApiClient>(() => FakeApiClient());
});
```

Use `pushNewScope()`/`popScope()` instead of `reset()` when a shared base set must survive.

### 5. Environments with `--dart-define`

- Keep a **single** `lib/main.dart` that reads `--dart-define` keys. Add per-flavor entry points (`main_dev.dart`, `main_prod.dart`) only when native config differs per flavor (Firebase options, bundle IDs, icons); reuse what the project already has.
- Give non-secret keys a dev default so `flutter run` works without flags.

```dart
// lib/config/env.dart
abstract final class Env {
  static const flavor = String.fromEnvironment('FLAVOR', defaultValue: 'dev');
  static const apiBase = String.fromEnvironment('API_BASE',
      defaultValue: 'https://api.dev.example.com');
  static bool get isProd => flavor == 'prod';
}
```

- Run: `flutter run --dart-define=FLAVOR=dev`, or `--dart-define-from-file=config/dev.json` for many keys.
- Native flavors: `flutter build apk --flavor dev -t lib/main_dev.dart`.

### 6. Build modes

- **debug** — assertions on, JIT; development and most test runs.
- **profile** — AOT with DevTools attached; the only mode with representative performance numbers.
- **release** — AOT, no debugging; store builds.

### 7. Code generation with `build_runner`

- Configure generators once in a root `build.yaml`.
- `dart run build_runner build` once; `dart run build_runner watch` during development. Projects on an older `build_runner` still need `--delete-conflicting-outputs`.
- Commit generated files (`*.g.dart`, `*.freezed.dart`) unless project policy forbids it; otherwise every clean checkout must run codegen before `analyze`, `test` and `build`.

### 8. Asset bundling

- Declare assets under `flutter.assets:` grouped by domain (`assets/images/`, `assets/config/`). Only declared files and directories are bundled; subdirectories need their own entry.
- Keep `Image.asset` paths static; an asset path built at runtime from remote config fails when that file was never declared.

## Red Flags

- `Dio()`, `AppDatabase()`, `Talker()` or a repository instantiated at module scope or inside a widget.
- `GetIt.instance` inside class bodies, `build` methods or Riverpod provider bodies.
- `setupLocator()` called after `runApp()`, or registrations that resolve a dependency registered later with `registerSingleton`.
- get_it added to a Riverpod project, or one dependency registered in both containers.
- Tests that share a locator without `reset()`/`pushNewScope()` — order-dependent failures.
- Test-only or codegen-only packages in `dependencies:`.
- Secrets passed via `--dart-define` to a release build; the values are recoverable from the APK/IPA. Fetch them from a backend.
- A flavor that silently falls back to a prod base URL because a `--dart-define` was not passed.

## Verification

- [ ] `flutter pub get` resolves with no conflicts; `dart run build_runner build` exits cleanly when codegen is used.
- [ ] `setupLocator()` runs before `runApp()`; no service is instantiated outside a registration (BLoC projects). Riverpod projects: `ProviderScope` wraps the root and tests use `ProviderScope(overrides: [...])`.
- [ ] Constructor-injected classes are tested without a locator; locator-dependent tests reset the graph in `setUp`.
- [ ] `flutter analyze` and `flutter test` pass.
- [ ] A release build succeeds for each flavor and target the SPEC's `Build:` command declares.
- [ ] No `dependency_overrides` without a documented reason.
