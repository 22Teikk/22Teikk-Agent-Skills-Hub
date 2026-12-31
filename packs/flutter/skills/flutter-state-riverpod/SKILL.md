---
name: flutter-state-riverpod
description: "Riverpod 3.x variant for projects declaring flutter_riverpod: Notifier, AsyncNotifier, @riverpod codegen, family, AsyncValue, ref.watch/select, ProviderScope overrides. Use when writing or reviewing Riverpod providers."
version: 1.0.0
platform: flutter
depends-on: [flutter-state-bloc]
---

# Flutter State Management: Riverpod 3.x

## Overview

Riverpod 3.x is the variant state layer for projects that declare `flutter_riverpod`; the pack default is BLoC (`flutter-state-bloc`). Do not add Riverpod to a project that already uses `flutter_bloc`. Riverpod replaces `provider`'s runtime `InheritedWidget` lookups with a **compile-time-safe provider graph**: a provider is a top-level `final` (or generated) declaration, so a missing dependency is a compile error rather than a `ProviderNotFoundException` at runtime.

Three properties drive every rule below:

- **Async-first.** `AsyncNotifier` / `FutureProvider` model loading, data, and error as one `AsyncValue<T>` instead of hand-rolled `isLoading` booleans.
- **Unified `Ref`.** In 3.x `Ref` has no type parameter and no subclasses (`FutureProviderRef` etc. are gone). `state` and `future` live on the notifier, not on `ref`.
- **Declared lifecycle.** Disposal is explicit (`autoDispose`, `ref.onDispose`, `ref.keepAlive()`), never implicit. State that outlives its screen does so because someone wrote it down.

`StateProvider`, `StateNotifierProvider`, and `ChangeNotifierProvider` are legacy in 3.x (not removed; imported from `package:flutter_riverpod/legacy.dart`), so use `Notifier` / `AsyncNotifier` in new code.

## When to Use

- Use when adding, refactoring, or reviewing Riverpod providers in a Flutter Dart 3+ app.
- Use when writing `Notifier`, `AsyncNotifier`, `StreamNotifier`, or `@riverpod` codegen providers.
- Use when choosing between `.family`, `.autoDispose`, `keepAlive`, and `select`.
- Use when wiring services/repositories as providers and overriding them in tests (Riverpod projects do not use get_it).
- Use when a widget rebuilds too often and the fix is a scoped subscription.
- Do not use for projects that declare `flutter_bloc` — use `flutter-state-bloc`.
- Do not use for legacy `ChangeNotifier` maintenance or migration — use `flutter-state-provider`.
- Do not use for purely ephemeral widget-local state (scroll offset, focus, text controllers); `setState` inside a `StatefulWidget` is correct there. Widget composition rules live in `flutter-ui`.

## Core Process

### 1. Providers: `Notifier` and `AsyncNotifier`

Pick the smallest provider that expresses the job:

| Need | Provider |
|---|---|
| Immutable value or service instance (DI) | `Provider<T>` |
| One-shot async read, no mutations | `FutureProvider<T>` |
| Continuous async source (sockets, Firestore, sensors) | `StreamProvider<T>` |
| Mutable synchronous state with methods | `NotifierProvider<N, T>` |
| Mutable state whose initial load is async | `AsyncNotifierProvider<N, T>` |
| Mutable state backed by a stream | `StreamNotifierProvider<N, T>` |

`ProviderScope` must wrap the app exactly once, at the root:

```dart
void main() => runApp(const ProviderScope(child: MyApp()));
```

Hand-written form:

```dart
final taskRepositoryProvider = Provider<TaskRepository>(
  (ref) => TaskRepository(ref.watch(dioProvider)),
);

class TaskListNotifier extends AsyncNotifier<List<Task>> {
  @override
  Future<List<Task>> build() async =>
      ref.watch(taskRepositoryProvider).fetchAll();

  Future<void> add(TaskDraft draft) async {
    state = const AsyncLoading();
    final next = await AsyncValue.guard(() async {
      await ref.read(taskRepositoryProvider).create(draft);
      return ref.read(taskRepositoryProvider).fetchAll();
    });
    if (!ref.mounted) return; // provider may have been disposed during the await
    state = next;
  }
}

final taskListProvider =
    AsyncNotifierProvider<TaskListNotifier, List<Task>>(TaskListNotifier.new);
```

Codegen form (`riverpod_annotation` + `riverpod_generator`) is preferred for new code — it derives the provider type and the family parameters from the signature, and a function provider takes a plain `Ref ref`:

```dart
part 'task_list.g.dart';

@riverpod
class TaskList extends _$TaskList {
  @override
  Future<List<Task>> build() async =>
      ref.watch(taskRepositoryProvider).fetchAll();
}
```

Generated providers are `autoDispose` by default; opt out explicitly with `@Riverpod(keepAlive: true)` for app-lifetime state such as auth session or feature flags. Run the generator with `dart run build_runner watch`; commit the `.g.dart` output only if the project already tracks generated files.

### 2. `AsyncValue`: loading, data, error

Render async state through `AsyncValue` instead of unwrapping it by hand. `AsyncValue<T>` is a sealed union of `AsyncData`, `AsyncLoading`, and `AsyncError`; render it exhaustively.

```dart
final tasks = ref.watch(taskListProvider);
return tasks.when(
  data: (items) => TaskListContent(items: items),
  loading: () => const LoadingSpinner(),
  error: (err, stack) => ErrorScreen(
    message: err.toString(),
    onRetry: () => ref.invalidate(taskListProvider),
  ),
);
```

- Wrap every mutation in `AsyncValue.guard` — it converts a thrown exception into `AsyncError` with the stack trace preserved, instead of an unhandled zone error. After any `await` in a notifier method, check `ref.mounted` before touching `ref` or `state`; using a disposed `Ref` throws.
- `Mutation` (`flutter_riverpod/experimental/mutation.dart`) tracks a UI-triggered action's pending/success/error state, but its API is experimental; prefer the `AsyncValue.guard` pattern unless the project opts in.
- Use `ref.invalidate(provider)` (or `ref.invalidateSelf()` inside a notifier) to force a re-`build()` for pull-to-refresh and retry buttons.
- `AsyncError` is a **state**, not an exception: a screen that only handles `data` and `loading` silently shows a spinner forever when the network fails.
- Riverpod 3.x retries a failing provider automatically (up to 10 times by default; `Error`s are not retried), so a hand-rolled retry loop multiplies attempts. For non-retryable failures (validation, 4xx), return `null` from the `retry` callback on the provider (`retry: (count, error) => null`) or on `ProviderScope`.
- `.value` is nullable; use `requireValue` only after proving the data state.

### 3. Modifiers: `family`, `autoDispose`, and disposal

- **`.family`** parameterizes a provider by an argument. The argument must have stable `==`/`hashCode` (an `int`, a `String`, or a Dart 3 record / `Equatable` value) — otherwise every rebuild allocates a new provider instance and leaks.
- **`.autoDispose`** destroys the provider state when the last listener goes away. Use it for screen-scoped state; the auth session, the router, and warm caches need to outlive their listeners.
- Always pair a subscription with cleanup. `ref.onDispose` is the only place a stream subscription, `Timer`, or controller should be torn down.
- `ref.keepAlive()` inside an `autoDispose` provider pins the state once called — call it after a successful load to cache the result and drop failed or in-flight requests. The returned link's `close()` releases it.

```dart
@riverpod
Stream<TaskDetail> taskDetail(Ref ref, String taskId) {
  final sub = ref.watch(socketProvider).subscribe(taskId);
  ref.onDispose(sub.cancel); // no cleanup = leaked socket
  return sub.stream;
}
```

`family` + `autoDispose` together are correct for detail screens keyed by id, and wrong for a global cache — the second variant of the key spawns a second independent state tree.

### 4. `select`, and `ref.watch` vs `ref.read`

| Context | Call |
|---|---|
| Inside `build()` — the widget must rebuild on change | `ref.watch(provider)` |
| Inside `build()` — only one field matters | `ref.watch(provider.select((s) => s.field))` |
| Inside a callback (`onPressed`, `onTap`, form submit) | `ref.read(provider.notifier).method()` |
| Side effects on change (snackbar, navigation, analytics) | `ref.listen(provider, (prev, next) { ... })` |
| Inside another provider's `build()` — must react | `ref.watch(otherProvider)` |
| Inside another provider's method — one-shot read | `ref.read(otherProvider)` |

`select` is the primary rebuild-reduction tool: `ref.watch(cartProvider.select((c) => c.itemCount))` rebuilds the badge only when the count changes, not on every line-item edit. For async state, `selectAsync` awaits the narrowed value.

`ref.watch` inside a callback is always a bug — the callback runs outside the build phase, so the subscription is either ignored or throws. `ref.read` inside `build()` is the mirrored bug: it snapshots a stale value and never rebuilds.

### 5. Riverpod as dependency injection

In Riverpod projects the provider graph is the DI container (no get_it). Every collaborator — `Dio`, repositories, clocks, analytics — is a `Provider<T>`, so tests swap implementations without touching production code.

```dart
final dioProvider = Provider<Dio>((ref) {
  final dio = Dio(BaseOptions(baseUrl: Env.apiBaseUrl));
  ref.onDispose(dio.close);
  return dio;
});

final clockProvider = Provider<Clock>((ref) => const SystemClock());
```

Providers that need a value only known at runtime (a bootstrapped `SharedPreferences`, a platform channel handle) declare `throw UnimplementedError()` in their body and are overridden at the root `ProviderScope`. That keeps the "must be overridden" contract loud instead of silently returning a null-ish default. Repository and HTTP-client construction belong to `flutter-data-and-concurrency`.

### 6. Testing with overrides

```dart
test('loads tasks from the repository', () async {
  final container = ProviderContainer.test(
    overrides: [
      taskRepositoryProvider.overrideWithValue(FakeTaskRepository()),
    ],
  );

  expect(container.read(taskListProvider), const AsyncLoading<List<Task>>());
  await container.read(taskListProvider.future);
  expect(container.read(taskListProvider).requireValue, hasLength(3));
});
```

- `ProviderContainer.test()` disposes itself at the end of the test; if you construct a plain `ProviderContainer`, register `addTearDown(container.dispose)` in the same statement.
- Await `provider.future` (not an arbitrary `pump` duration) before asserting on async state.
- Widget tests wrap the subject in `ProviderScope(overrides: [...], child: widget)` so none boots the real network stack. The widget-test harness lives in `flutter-testing-and-benchmark`.
- Assert on state transitions, not on notifier internals; a test that reaches into `.notifier` to read private fields breaks on every refactor. 

## Red Flags

- A provider is read in a tree with no `ProviderScope` above it (or a second `ProviderScope` nested mid-tree, silently forking all state).
- `ref.watch` called inside `onPressed`, `onTap`, a `Timer` callback, or any non-`build` code path.
- A provider that creates a `StreamSubscription`, `Timer`, `TextEditingController`, or `Dio` instance with no matching `ref.onDispose`.
- `StateNotifierProvider` / `StateProvider` / `ChangeNotifierProvider` in new code without a written migration reason.
- `.family` keyed by a non-value object (a closure, a mutable model without `==`) — every rebuild allocates a fresh provider.
- `.autoDispose` applied to app-lifetime state (session, router, feature flags), or omitted on a per-detail-screen `family`.
- An `AsyncValue` consumed with `.value!`, `requireValue`, or a `data`/`loading`-only `when` — the error state is unhandled.
- A widget rebuilding on a whole state object where a single field is used (`select` missing).
- Business logic inside `build()` of a `ConsumerWidget` rather than inside a notifier method.

## Verification

- [ ] `ProviderScope` wraps the app exactly once at the root; runtime-bootstrapped providers are overridden there.
- [ ] Every provider's disposal is handled: `autoDispose` chosen deliberately, and `ref.onDispose` present for every subscription, timer, or controller.
- [ ] `ref.watch` appears only in `build()` / provider bodies; callbacks use `ref.read(...)` or `ref.listen`.
- [ ] `select` (or `selectAsync`) is used wherever a widget consumes a subset of a large state object.
- [ ] Every `AsyncValue` consumer handles `data`, `loading`, **and** `error`, with a retry path via `ref.invalidate`.
- [ ] Every mutation that can throw is wrapped in `AsyncValue.guard`.
- [ ] Tests override providers via `ProviderContainer.test(overrides: ...)` or `ProviderScope(overrides: ...)`; no real network in unit or widget tests.
- [ ] No legacy `StateNotifierProvider` / `StateProvider` / `ChangeNotifierProvider` introduced.
- [ ] `dart run build_runner build` succeeds, `flutter analyze` is clean, and `flutter test` passes.
