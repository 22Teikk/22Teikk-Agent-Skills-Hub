---
name: flutter-testing-and-benchmark
description: Flutter unit, widget, golden and performance tests. Use when writing WidgetTester tests, mocktail mocks, bloc_test blocTest/MockCubit/whenListen, drift in-memory DAO tests, matchesGoldenFile goldens, or watchPerformance/traceAction benchmarks.
version: 1.0.0
platform: flutter
depends-on: [flutter-e2e]
---

# Flutter Testing and Benchmarking (Dart 3+)

## Overview

Keep behavior and performance stable. Unit and widget tests use `flutter_test`, `mocktail` and `bloc_test`. The data layer is tested against a real in-memory drift database. Golden tests catch visual regressions. Frame timing is measured with `IntegrationTestWidgetsFlutterBinding.watchPerformance` / `traceAction` in profile mode on a device. Use the project's package versions.

## When to Use

- Writing unit tests for Dart code, Cubits/Blocs (`bloc_test`), repositories, or use cases.
- Writing widget tests with `WidgetTester` (`pumpWidget`, `pump`, `pumpAndSettle`, `find.*`).
- Setting up test doubles with `mocktail`.
- Authoring golden tests, or measuring startup, scroll jank and frame timing.
- Multi-screen journeys on a device: use `integration_test` (see `flutter-e2e`).
- Not for native Android/iOS tests.

## Core Process

### 1. Unit tests with `mocktail`

- Mock only what you own (repository, API client); never `Dio`, `Navigator`, `BuildContext` or drift's `Database`.
- Test repositories against a real in-memory database (§4); mock only the network or platform plugins.
- A test that mocks the component under test and asserts the mocked value is tautological: delete it. Delete leftover template tests (`expect(1 + 1, 2)`).

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

class _MockApi extends Mock implements TaskApi {}

void main() {
  late _MockApi api;
  late TaskRepository repo;

  setUp(() {
    api = _MockApi();
    repo = TaskRepository(api);
  });

  test('fetchAll returns mapped tasks on success', () async {
    when(() => api.fetchTasks()).thenAnswer(
      (_) async => [TaskDto(id: '1', title: 'Test', isCompleted: false)],
    );

    final tasks = await repo.fetchAll();

    expect(tasks, hasLength(1));
    verify(() => api.fetchTasks()).called(1);
  });
}
```

### 2. Cubit/Bloc tests with `bloc_test` (default)

`blocTest` drives events or methods and asserts emitted states. Add `MockRepo extends Mock implements Repo` as in §1.

```dart
blocTest<TaskListCubit, TaskListState>(
  'emits [Loading, Data] on load',
  build: () {
    when(() => repo.fetchAll()).thenAnswer((_) async => [Task(id: '1', title: 'Buy Milk')]);
    return TaskListCubit(repo);
  },
  act: (cubit) => cubit.load(),
  expect: () => [const Loading(), isA<Data>()],
  verify: (_) => verify(() => repo.fetchAll()).called(1),
);
```

For a Bloc, replace `act` with `bloc.add(const Load())`.

### 3. Widget tests

- `pumpWidget` for the first frame; `pump(Duration(...))` to advance time; `pumpAndSettle` to wait for animations and async work. Never `Future.delayed` or `sleep`.
- Always wrap in `MaterialApp`/`CupertinoApp` so theme and `MediaQuery` lookups work.
- Find by `Key`/type/text, not `tapAt(Offset)`.
- Inject a `MockCubit`/`MockBloc` with `BlocProvider.value`; stub `state`, and use `whenListen` for state streams.

```dart
class _MockTaskListCubit extends MockCubit<TaskListState> implements TaskListCubit {}

testWidgets('TaskListScreen renders tasks from the cubit', (tester) async {
  final cubit = _MockTaskListCubit();
  whenListen(
    cubit,
    Stream.value(Data([Task(id: '1', title: 'Buy Milk')])),
    initialState: const Loading(),
  );

  await tester.pumpWidget(MaterialApp(
    home: BlocProvider<TaskListCubit>.value(value: cubit, child: const TaskListScreen()),
  ));
  await tester.pump();

  expect(find.text('Buy Milk'), findsOneWidget);
});
```

### 4. Drift in-memory DAO tests (required for the data layer)

The data layer needs at least one test against a real in-memory drift database. A mock returning `[Transaction(amount: 25.50)]` and asserting `25.50` never touches SQL, so a wrong column type, bad `SUM` or broken query ships green.

```dart
import 'package:drift/native.dart';

void main() {
  late AppDatabase db;
  late TransactionDao dao;

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    dao = db.transactionDao();
  });

  tearDown(() async => db.close());

  test('insertThenSum returns exact total in minor units', () async {
    await dao.insert(TransactionsCompanion.insert(
      id: '1', amountMinor: 2550, currency: 'USD', createdAt: DateTime(2026, 1, 1),
    ));
    await dao.insert(TransactionsCompanion.insert(
      id: '2', amountMinor: 1099, currency: 'USD', createdAt: DateTime(2026, 1, 2),
    ));
    expect(await dao.totalMinor().getSingle(), 3649); // exact, no double drift
  });
}
```

This catches money stored as `double`: `REAL` sums drift, `INTEGER` minor units are exact. See references/domain-guardrails.md for the finance rules.

### 5. Riverpod variant (projects that declare `flutter_riverpod`)

- Widgets: wrap in `ProviderScope(overrides: [...])`; replace notifiers with `provider.overrideWith(() => _Fake())` and repositories with `overrideWithValue`.
- Non-widget: create a `ProviderContainer(overrides: [...])` (or `ProviderContainer.test` where available) and `addTearDown(container.dispose)`. Details in `flutter-state-riverpod`.

```dart
testWidgets('renders tasks from provider', (tester) async {
  await tester.pumpWidget(ProviderScope(
    overrides: [taskListNotifierProvider.overrideWith(() => _FakeTaskListNotifier())],
    child: const MaterialApp(home: TaskListScreen()),
  ));
  await tester.pumpAndSettle();
  expect(find.text('Buy Milk'), findsOneWidget);
});

test('refresh reloads the list', () async {
  final container = ProviderContainer(overrides: [
    taskRepositoryProvider.overrideWithValue(_FakeRepo()),
  ]);
  addTearDown(container.dispose);

  await container.read(taskListNotifierProvider.future);
  expect(container.read(taskListNotifierProvider), isA<AsyncData<TaskListUiState>>());
});
```

### 6. Golden (visual regression) tests

- Fix the surface: set `tester.view.physicalSize` and `tester.view.devicePixelRatio`, then `addTearDown(tester.view.reset)`.
- Pump a deterministic `ThemeData` and fixed text scale so snapshots do not vary.

```dart
testWidgets('TaskTile golden', (tester) async {
  tester.view.physicalSize = const Size(400, 200);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(MaterialApp(
    theme: _testTheme(),
    home: const TaskTile(task: Task(id: '1', title: 'Buy Milk')),
  ));

  await expectLater(find.byType(TaskTile), matchesGoldenFile('goldens/task_tile.png'));
});
```

- Re-baseline with `flutter test --update-goldens` only for intentional changes; commit the regenerated `.png` files.
- Raw goldens made on macOS often fail on Linux CI because font rendering differs. If CI is Linux, generate goldens there, or use `alchemist` (`goldenTest`), which renders CI goldens with the Ahem font and keeps readable platform goldens local.

### 7. `integration_test` (see `flutter-e2e`)

Use `integration_test` for cross-screen journeys on a real device or emulator (`flutter test integration_test/ -d <device>`); setup, finders and CI are in `flutter-e2e`. Patrol is opt-in, only for native UI that `WidgetTester` cannot reach (permission dialogs, biometrics, notifications).

### 8. Performance measurement

Measure on a real device in profile mode (`--profile`), with a known workload (cold start, scroll, image decode). Debug-mode numbers are not valid.

- `binding.watchPerformance(action, reportKey: ...)` records frame timing for the action into `binding.reportData`. Assert on the build and rasterizer timings (`90th_percentile_frame_build_time_millis`, `90th_percentile_frame_rasterizer_time_millis`, `worst_*`) against the project's frame budget (16.7 ms at 60 Hz, 8.3 ms at 120 Hz). `missed_frame_build_budget_count` and `missed_frame_rasterizer_budget_count` use a fixed 16 ms budget, so treat them as diagnostics, not a pass/fail gate.
- `binding.traceAction(action, reportKey: 'timeline')` records a full timeline; summarize it with `TimelineSummary` in the driver's `responseDataCallback`.
- `Timeline.startSync`/`finishSync` only add custom trace events; they return no measurements.
- Run with `flutter drive --driver=test_driver/integration_test.dart --target=integration_test/scroll_perf_test.dart --profile`. Use DevTools (Performance tab) for interactive profiling.

```dart
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('task list scroll stays within the frame budget', (tester) async {
    app.main();
    await tester.pumpAndSettle();

    await binding.watchPerformance(() async {
      await tester.fling(find.byType(ListView), const Offset(0, -600), 1000);
      await tester.pumpAndSettle();
    }, reportKey: 'scroll');

    // Project target, not a Flutter constant: 8.3 ms for a 120 Hz target device.
    const budgetMs = 16.7;
    final summary = binding.reportData!['scroll'] as Map<String, dynamic>;
    expect(summary['90th_percentile_frame_build_time_millis'], lessThan(budgetMs));
    expect(summary['90th_percentile_frame_rasterizer_time_millis'], lessThan(budgetMs));
  });
}
```

## Red Flags

- Tests waiting with `Future.delayed` or `sleep`.
- Mocking classes you do not own, or mocking the component under test.
- Template tests left in `test/`.
- Data layer "tested" only through mocked repositories, with no drift in-memory DAO test.
- Money asserted as `double` instead of integer minor units.
- Golden tests whose surface size or font scale changes between runs, or that forget `addTearDown(tester.view.reset)`.
- Performance numbers taken in debug mode.
- `pumpWidget` without a `MaterialApp`/`CupertinoApp` ancestor.
- Coordinate taps (`tapAt`) instead of `find.byKey`/`find.byType`.

## Verification

- [ ] `flutter analyze` clean and `flutter test` green.
- [ ] At least one drift in-memory DAO test per relational schema.
- [ ] Cubit/Bloc logic covered with `blocTest`; widget tests use `MockCubit`/`whenListen` (or `ProviderScope` overrides in Riverpod projects).
- [ ] Goldens committed and regenerated only intentionally via `--update-goldens`.
- [ ] Performance recorded in profile mode on a real device.
