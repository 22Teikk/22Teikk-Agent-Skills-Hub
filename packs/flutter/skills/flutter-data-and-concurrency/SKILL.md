---
name: flutter-data-and-concurrency
description: Handles Dart/Flutter async and concurrency in Flutter Dart 3+ projects. Use when writing Future/async-await pipelines, Streams and StreamControllers, isolates (Isolate.run, Isolate.spawn, compute), handling errors in async contexts, or consuming FutureBuilder/StreamBuilder. This is the data-layer entry point — repositories expose Future/Stream APIs; deep networking lives in flutter-data-networking and local persistence in flutter-data-persistence.
version: 1.0.0
platform: flutter
depends-on: [flutter-data-networking, flutter-data-persistence, flutter-error-handling, flutter-state-bloc, flutter-state-riverpod, flutter-ui]
---

# Flutter Data and Concurrency (Dart 3+)

## Overview

This skill owns the **async/concurrency core** of the Flutter data layer: Dart's `Future`/`Stream`/`Isolate` primitives, the repository seam, and the money/migration guardrails every data change must keep. Data sources (network, database) sit **behind repositories**, and the repositories expose `Future`- and `Stream`-shaped APIs that state holders and widgets consume.

HTTP, DTOs and API clients belong to `flutter-data-networking`; local storage and migrations to `flutter-data-persistence`; state holders to `flutter-state-bloc` (default) or `flutter-state-riverpod`; global error handlers and `Result`/`Failure` types to `flutter-error-handling`.

## When to Use

- Use when writing or reviewing `Future`/`async-await` pipelines, `Stream`s, or `StreamController`s.
- Use when moving CPU-heavy work off the main isolate with `Isolate.run`, `Isolate.spawn`, or `compute`.
- Use when handling errors that occur in asynchronous contexts (failed Futures, stream `onError`, unhandled zone errors).
- Use when designing a repository whose API is `Future`/`Stream` shaped.
- Use when a widget needs `FutureBuilder`/`StreamBuilder` for a simple one-off async value.
- Do not use for `dio` requests, interceptors, retrofit clients, or DTO codegen — see `flutter-data-networking`.
- Do not use for drift tables, hive boxes, migrations, or `shared_preferences` — see `flutter-data-persistence`.
- Do not use when only changing UI code — see `flutter-ui`.

## Core Process

### 1. `Future` / `async-await`: one-shot async work

- Default to `async`/`await` over `.then()` chains; reach for `.then` only when transforming a one-shot without nesting.
- Use `Future.wait` when independent Futures can run in **parallel** — sequential `await`s of independent calls are strictly slower.
- Bound runaway work with `.timeout(Duration(...))`; a hung Future otherwise stalls the `await` forever.
- A Future that completes with an error and has no listener/rejection handler becomes an **unhandled async error** in the enclosing zone (see section 4).

```dart
// Independent one-shots run concurrently, not one after another.
final results = await Future.wait([fetchAccount(), fetchProfile()]);
final account = results[0] as Account;

final quick = await slowCall().timeout(const Duration(seconds: 5));
```

### 2. `Stream`: continuous async values

- `Stream` is the right shape for anything that re-emits: a database query that updates on change, a WebSocket, push notifications, progress reporting.
- Single-subscription streams deliver each event to **one** listener; call `asBroadcastStream()` when several consumers must share one source.
- Prefer `Stream.fromFuture` for a one-shot, `async*` generators for sequences you compute, and `StreamController` only when an external push API requires it — and always `close()` it.
- Every `StreamSubscription` must eventually be cancelled: in a Cubit/Bloc `close()` override (or let `emit.forEach` own it), in Riverpod via `ref.onDispose(sub.cancel)`.

```dart
Stream<int> countdown(int from) async* {
  for (var i = from; i >= 0; i--) {
    yield i;
    await Future.delayed(const Duration(seconds: 1));
  }
}

// A push API needs a controller — close it with its owner or it leaks forever.
class SyncCubit extends Cubit<SyncState> {
  SyncCubit(this._repo) : super(const SyncState.idle()) {
    _sub = _repo.watchProgress().listen(_controller.add);
  }
  final SyncRepository _repo;
  final _controller = StreamController<double>.broadcast();
  late final StreamSubscription<double> _sub;

  @override
  Future<void> close() async {
    await _sub.cancel();
    await _controller.close();
    return super.close();
  }
}
```

### 3. Isolates: CPU-heavy work off the main isolate

- Dart's event loop is non-blocking for **I/O** (HTTP, DB, files) — you do not need an isolate for those.
- Reach for an isolate only for **CPU-bound** work: parsing a multi-MB JSON payload, image processing, hashing/crypto, large list transforms.
- `Isolate.run` (Dart 2.19+): runs the computation in a new isolate and returns a `Future` — the default choice for one-shot work.
- `compute()` (from `package:flutter/foundation.dart`): Flutter's wrapper for the same one-shot pattern; runs the callback in a new isolate and returns a `Future`. On web (no isolates) it runs on the main isolate.
- `Isolate.spawn`: only for long-lived workers that need bidirectional `SendPort`/`ReceivePort` messaging.
- The closure and its argument must be sendable across isolates (JSON-able / transferable) — no captured mutable state.

```dart
import 'dart:isolate';

Future<List<Transaction>> parseHugePayload(String rawJson) {
  return Isolate.run(() {
    final list = jsonDecode(rawJson) as List<dynamic>;
    return list.map((e) => Transaction.fromJson(e as Map<String, dynamic>)).toList();
  });
}

// Flutter flavour — same contract, via package:flutter/foundation.dart.
final parsed = await compute(_parseJson, rawJson);

List<Transaction> _parseJson(String rawJson) {
  final list = jsonDecode(rawJson) as List<dynamic>;
  return list.map((e) => Transaction.fromJson(e as Map<String, dynamic>)).toList();
}
```

### 4. Error handling in async contexts

- Wrap `await` in `try/catch` where the caller must react to failure; convert to typed exceptions or sealed `Failure`/`Result` at the repository boundary (see `flutter-error-handling`).
- Stream errors are **asynchronous**: a `try/catch` around `stream.listen(...)` catches nothing. Handle them in the `onError` callback, or `await for (event in stream)` inside a `try/catch`.
- A Future you intentionally ignore (fire-and-forget) still surfaces its error later. Mark it with `unawaited(future)` (from `dart:async`) so the intent is explicit and the `unawaited_futures` lint is satisfied.
- Errors that escape every handler reach `PlatformDispatcher.instance.onError`, where the app installs its global catch-all (owned by `flutter-error-handling`).
- An empty `catch {}` hides the failure; at minimum log with the project's logging library (`talker`).

```dart
// Stream errors arrive on the subscription, not in the surrounding scope.
_sub = stream.listen(
  _controller.add,
  onError: (Object e, StackTrace st) => talker.error(e, st, 'watch failed'),
);

// Fire-and-forget that can fail — be explicit about ignoring it.
unawaited(context.read<SyncCubit>().sync());
```

### 5. Async in widgets: `FutureBuilder` / `StreamBuilder`

- For a single widget-scoped async value (a one-shot read that lives with one widget), `FutureBuilder`/`StreamBuilder` are fine.
- In a BLoC app the default is a `Cubit`/`Bloc` emitting `Loading | Data | Error` states; Riverpod apps use `AsyncValue` — both model the three states with retry, which a hand-rolled `setState` + FutureBuilder does not (see `flutter-state-bloc` for BLoC, `flutter-state-riverpod` for Riverpod).
- If you do use `FutureBuilder`, keep `setState` out of `builder` (it runs during build), and give the Future a stable identity — a Future created inside `build()` refetches on every rebuild.

```dart
FutureBuilder<List<Transaction>>(
  future: repository.fetchAll(), // hoisted — created once, not in build()
  builder: (context, snap) => switch (snap.connectionState) {
    ConnectionState.waiting => const CircularProgressIndicator(),
    _ when snap.hasError => ErrorText(snap.error.toString()),
    _ => ListView(children: [for (final t in snap.data ?? const []) TransactionTile(t)]),
  },
)
```

### 6. The repository seam

- Data sources (the dio client, the drift database) are reached through a repository, so widgets and state holders do not touch `Dio` or a `Database`/`Box` handle.
- The repository exposes the async API: one-shot reads return `Future`, reactive reads return `Stream`. Wiring (get_it registrations, or providers in Riverpod projects) is `flutter-di-and-build`; state-holder wiring is `flutter-state-bloc` (default) or `flutter-state-riverpod`; the concrete HTTP and DB mechanics are the two split skills.

```dart
class TransactionRepository {
  TransactionRepository(this._api, this._db);
  final ApiClient _api;   // constructed in flutter-data-networking
  final AppDatabase _db;  // constructed in flutter-data-persistence

  Future<Transaction?> getById(String id) async =>
      (await _api.getTransaction(id)).toDomain();
  Stream<List<Transaction>> watchAll() => _db.watchRecent(); // drift watch()
  Future<void> sync() async {
    final remote = await _api.fetchTransactions(); // dio call
    await _db.replaceAll(remote);                  // drift batch insert
  }
}
```

Consume a repository `Stream` in a Bloc with `emit.forEach` (see `flutter-state-bloc`) or in Riverpod with `StreamProvider` (see `flutter-state-riverpod`).

## Data-layer guardrails (block on these before ship)

- Money is stored as `int` minor units (cents) end-to-end, not `double` / fractional `num`, because binary floating point rounds amounts. A drift `SUM()` over money must be declared `Expression<int>`, not `Expression<double>` — a `REAL` column silently drifts on device.
- `schemaVersion` bumps ship a migration. Without a matching `MigrationStrategy.onUpgrade`, drift throws when the updated app opens the database, leaving users locked out of their data. Deep guidance: `flutter-data-persistence`.
- Prove the schema with a real in-memory database test, not a mocked repository — a mock that returns the asserted value never runs the SQL. Use `NativeDatabase.memory()`. See `flutter-testing-and-benchmark`.

## Red Flags

- `Isolate.spawn` used for a one-off computation when `Isolate.run`/`compute` would do.
- A `StreamController` never `close()`d, or a `StreamSubscription` never cancelled.
- `setState` (or `state = ...`) after `await` without a `mounted`/lifecycle guard.
- A Future created **inside** `FutureBuilder.build()` — it refetches on every rebuild.
- `try/catch` around `Stream.listen` as if it caught asynchronous delivery errors.
- Unhandled async errors: a Future or `async*` generator error with no listener/`onError`.
- Money stored as `double`, or a drift `SUM()` returning `Expression<double>`.
- A data layer "covered" only by mocked-repository tests; no in-memory DAO test.

## Verification

- [ ] CPU-bound work runs via `Isolate.run`/`compute`, never on the main isolate; isolates are not used for pure I/O.
- [ ] Every `StreamController` is `close()`d and every `StreamSubscription` is cancelled with its owner.
- [ ] `Future`/`Stream` errors surface as typed exceptions or sealed `Failure`s — never `print`.
- [ ] Fire-and-forget Futures use `unawaited()`; no silently-ignored Futures.
- [ ] `FutureBuilder`/`StreamBuilder` only for widget-scoped one-shots; app-level async state uses the BLoC state layer (or Riverpod `AsyncValue` in Riverpod projects) with a handled error state.
- [ ] Repositories expose `Future`/`Stream` APIs and hide `Dio`/`Database`/`Box` handles from widgets and state holders.
- [ ] Money values use `int` minor units end-to-end; `SUM()` over money columns returns `int`.
- [ ] `schemaVersion` increases ship a matching `MigrationStrategy.onUpgrade` (see `flutter-data-persistence`).
- [ ] At least one drift in-memory DAO test exists for every relational schema.
