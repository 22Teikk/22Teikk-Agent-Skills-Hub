---
name: flutter-state-provider
description: Maintain legacy Flutter apps on Provider 6.x and migrate them to Cubit. Use when a project declares provider and you touch ChangeNotifierProvider, context.watch/read/select, Consumer, MultiProvider or ProxyProvider, or plan a move off Provider.
version: 1.0.0
platform: flutter
depends-on: [flutter-state-riverpod]
---

# Flutter State Management — Provider 6.x (Legacy Maintenance)

## Overview

`provider` is in maintenance mode: compatibility and bug fixes only. Existing apps keep working, so keep the code correct while you maintain it and move features off it when you touch them. New features never go on Provider; they go on `flutter-state-bloc` (pack default), or on `flutter-state-riverpod` only when the project already uses Riverpod.

## When to Use

- A project already declares `provider` and you change a screen that reads from it.
- Debugging `ProviderNotFoundException`, rebuild storms, or a UI that never updates after a model change.
- Fixing or testing an existing `ChangeNotifier`.
- Migrating a Provider feature to Cubit.
- Do not use to introduce Provider into a project that lacks it.
- Widget-tree composition belongs to `flutter-ui`.

## Core Process

### 1. ChangeNotifier models

Mutate private fields, then call `notifyListeners()`. Expose unmodifiable views, never the mutable collection.

```dart
class CartModel extends ChangeNotifier {
  CartModel(this._repository);
  final CartRepository _repository;

  final List<Item> _items = [];
  bool _loading = false;

  List<Item> get items => UnmodifiableListView(_items);
  bool get isLoading => _loading;

  Future<void> load() async {
    _loading = true;
    notifyListeners();
    _items..clear()..addAll(await _repository.fetch());
    _loading = false;
    notifyListeners();
  }
}
```

Provide it at the feature route root, not at `MaterialApp`, unless it is truly app-scoped:

```dart
ChangeNotifierProvider(
  create: (context) => CartModel(context.read<CartRepository>())..load(),
  child: const CartScreen(),
)
```

`create:` disposes the notifier; `.value` does not. Use `.value` only for an instance owned elsewhere (tests, a pre-built object).

### 2. Reading and writing

| API | Rebuilds | Legal in |
|---|---|---|
| `context.watch<T>()` | whole `build()` on any notify | `build()` only |
| `context.select<T, R>(f)` | only when `R` changes | `build()` only |
| `context.read<T>()` | never | callbacks, `initState`, `create:` |
| `Consumer<T>` / `Selector<T, R>` | only the builder subtree | `build()` |

- Write through `read`: `onPressed: () => context.read<CartModel>().add(item)`. `watch` in a callback throws or subscribes the whole screen.
- Prefer `select`, `Consumer` or `Selector` over one top-level `watch` on a large screen. `Consumer.child` is built once.
- `provider` has no `ConsumerWidget`; that is Riverpod.
- `Provider.of<T>(context)` listens by default; in callbacks pass `listen: false`, or use `context.read`.

### 3. MultiProvider and ProxyProvider

A provider can only read providers declared above it.

```dart
MultiProvider(
  providers: [
    Provider<ApiClient>(create: (_) => ApiClient()),
    ChangeNotifierProvider(create: (c) => AuthModel(c.read<ApiClient>())),
    ChangeNotifierProxyProvider<AuthModel, CartModel>(
      create: (c) => CartModel(c.read<CartRepository>()),
      update: (c, auth, cart) => cart!..onUserChanged(auth.userId),
    ),
  ],
  child: const App(),
)
```

`ProxyProvider` derives a plain value; `ChangeNotifierProxyProvider` derives a notifier. In `update:` mutate the existing notifier; constructing a new one leaks the old one's listeners.

### 4. Lifecycle

- Override `dispose()` to cancel `StreamSubscription`s, `Timer`s and controllers the notifier owns, then call `super.dispose()` last.
- Providers are lazy; pass `lazy: false` only when construction must happen eagerly (analytics session, socket).
- Never call `notifyListeners()` after `dispose()` (usually from an async callback); guard with a `_disposed` flag or cancel the work in `dispose()`.

### 5. Testing

Unit-test the notifier as a plain Dart object: `addListener` to count notifications, then `dispose()`. Widget-test with `ChangeNotifierProvider<T>.value(value: fake, child: MaterialApp(...))` above the widget under test.

## Migration: Provider to Cubit

Migrate one feature at a time. Provider's `MultiProvider` and `BlocProvider` coexist, so convert one route subtree per step. Touched feature: migrate. Frozen or end-of-life app: keep Provider. Untouched screen: leave it.

| Provider | Cubit (`flutter-state-bloc`) |
|---|---|
| `ChangeNotifier` with mutable fields | `Cubit<State>` with an immutable state class |
| `notifyListeners()` | `emit(newState)` |
| `bool _loading` + data fields | one state type with a status (loading/success/failure) |
| `ChangeNotifierProvider` | `BlocProvider` (`create:` closes the cubit) |
| `Provider<T>` (plain DI) | get_it registration with constructor injection |
| `ProxyProvider` | constructor-injected dependency; listen to the upstream cubit's `stream` |
| `context.watch<T>()` | `BlocBuilder`, or `context.watch<C>()` / `context.select` from flutter_bloc |
| `context.read<T>()` | `context.read<C>()` |
| `Consumer` / `Selector` | `BlocBuilder` / `BlocSelector` (use `buildWhen` to narrow) |
| `dispose()` override | `close()` override |

Steps per feature:

1. Write the immutable state class and the `Cubit`; port each mutating method to a single `emit`.
2. Swap the provider at the route root for `BlocProvider`; swap each read per the table.
3. Delete the `ChangeNotifier` file and its `MultiProvider` entry once unreferenced.
4. Port the unit tests to `bloc_test` and run them.
5. Note the feature as migrated or deferred, with a reason.

If the project already uses Riverpod, the equivalent targets are `Notifier` / `AsyncNotifier`, `ref.watch`, `ref.read`, `ref.onDispose`, with `ProviderScope` above `MultiProvider` during the transition (see `flutter-state-riverpod`).

## Red Flags

- `context.watch` or listening `Provider.of` inside `onPressed`, `initState` or any callback.
- A notifier owning a subscription, timer or controller with no `dispose()` override.
- A mutation that changes a field but never calls `notifyListeners()`.
- `ChangeNotifierProvider.value(value: MyModel())`: inline construction leaks because `.value` never disposes.
- A non-app-scoped notifier provided at `MaterialApp`: stale state survives logout.
- A getter returning the mutable `List`/`Map` field.
- `ProviderNotFoundException`: the provider is not an ancestor of the reading context (reading in the same `build()` that creates it, or across a route push).
- New feature code added on Provider.
- A migration note says "converted" while the `ChangeNotifier` file or `MultiProvider` entry still exists.

## Verification

- [ ] Every notifier that owns resources overrides `dispose()` and calls `super.dispose()` last.
- [ ] `read` is used in callbacks; `watch`/`select` appear only inside `build()`.
- [ ] Every mutating method ends in `notifyListeners()`, checked by a unit test that counts notifications.
- [ ] Providers are scoped to the route that owns them.
- [ ] No new feature code was added on Provider.
- [ ] Migrated features have no residual `MultiProvider` entry or `ChangeNotifier` file, and their tests pass.
- [ ] `flutter analyze` is clean and `flutter test` passes.
