---
name: android-data-and-concurrency-kotlin
description: Handles data operations and concurrency in Kotlin. Use when writing Kotlin Coroutines, flows (StateFlow, SharedFlow), Retrofit network requests, Kotlin Serialization converters, or Room database operations.
version: 1.0.0
platform: android
depends-on: [android-testing-and-benchmark-kotlin]
---

# Android Data and Concurrency (Kotlin Stack)

## Overview

Manage asynchronous data streams, networking, serialization, and local databases in Kotlin. Follow Clean Architecture by separating concerns between network sources, local Room databases, repositories, and domain thread-concurrency boundaries.

## When to Use

- Use when implementing data layer components, repositories, or data sources in Kotlin-based Android apps.
- Use when designing network requests using Retrofit and OkHttp in Kotlin.
- Use when serializing/deserializing JSON payloads using Kotlin Serialization.
- Use when configuring Room database access, tables, entities, or DAOs.
- Use when handling async execution via Coroutines (Scope, Dispatchers) and Flow API.
- For Java code or RxJava/CompletableFuture concurrency, use `android-data-and-concurrency-java` instead.

## Core Process

### 1. Coroutines & Dispatchers
- **ViewModel Scope**: Launch coroutines from the ViewModel with `viewModelScope.launch`, so they are cancelled with it.
- **Thread Safety**: Suspend Room and Retrofit calls are main-safe and need no dispatcher switch. Wrap blocking work (file I/O, blocking APIs) in `withContext(Dispatchers.IO)` inside the repository, so callers can stay on the main thread.

```kotlin
class TaskRepositoryImpl @Inject constructor(
    private val apiService: TaskApiService,
    private val taskDao: TaskDao
) : TaskRepository {
    override suspend fun getTasks(): List<Task> {
        val remoteTasks = apiService.fetchTasks()
        taskDao.insertTasks(remoteTasks.map { it.toEntity() })
        return taskDao.getTasksOnce()
    }
}
```

### 2. Reactive Data Streams with Kotlin Flow
- **Room Integration**: Return `Flow<List<Entity>>` from DAOs to get real-time updates from database.
- **Flow Collection**: Collect flows in Compose with `collectAsStateWithLifecycle()`; plain `collectAsState()` keeps collecting while the app is in the background.
- **State and events**: Use `StateFlow` for state (requires initial value). Model ViewModel events (navigation, messages) as state updates the UI consumes; a `Channel` or `SharedFlow` does not guarantee delivery when the ViewModel outlives the UI.

```kotlin
@Dao
interface TaskDao {
    @Query("SELECT * FROM tasks")
    fun getTasksFlow(): Flow<List<TaskEntity>>
}
```

### 3. Retrofit + Kotlin Serialization
- Define DTO data classes annotated with `@Serializable` and use `kotlinx.serialization` converter.

```kotlin
@Serializable
data class TaskDto(
    @SerialName("id") val id: String,
    @SerialName("title") val title: String,
    @SerialName("is_completed") val isCompleted: Boolean
)

interface TaskApiService {
    @GET("tasks")
    suspend fun fetchTasks(): List<TaskDto>
}
```

### 4. Room Database Operations
- Mark Room query methods as `suspend` unless they return `Flow`.
- Use Room `@Transaction` for multi-step database operations to guarantee atomicity.

```kotlin
@Database(entities = [TaskEntity::class], version = 1, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun taskDao(): TaskDao
}
```

#### Data-layer guardrails (resolve before ship)

- **`exportSchema = false` + no `Migration`** is a data-loss trap. The moment `version` bumps in a released app, users with the old schema get a crash or a destructive fallback. Set `exportSchema = true` (commit the schema JSON) and provide a `Migration` for every version bump. A shipped app with `exportSchema = false` and no migration path is a **production blocker**, not a nit.
- Store values that must be exact as integers or decimals, because `Double`/`Float` lose precision. For money use `Long` minor units (cents) or `BigDecimal`; a `SUM()` over a money column must return `Long`/`BigDecimal`, not `Flow<Double>`. See references/domain-guardrails.md.
- Prove the schema with a **Room in-memory DAO test** (insert → query/`SUM` → assert exact value), not a mocked repository — see `android-testing-and-benchmark-kotlin`.

## Red Flags

- Using `GlobalScope` or `runBlocking` in application code (`runBlocking` on the main thread causes ANRs).
- Performing network operations or parsing heavy JSON on the Main thread.
- Standard Room DAO query methods not marked with `suspend` or returning `Flow`.
- Committing Room database schema changes without incrementing database version and providing migration paths.

## Verification

- [ ] No blocking database or file calls run on `Dispatchers.Main`.
- [ ] Room DAOs utilize `suspend` or return a `Flow`.
- [ ] Network exceptions are handled safely (e.g. using `try-catch` blocks).
- [ ] Flow collection in Composables uses `collectAsStateWithLifecycle()`.
- [ ] Coroutine scopes are linked correctly to views (e.g. using `viewModelScope` or `lifecycleScope`).

## Escalation — topics beyond this skill's scope

This skill covers Coroutines, Flow, Retrofit, Room, and Kotlin Serialization. For paging (Paging 3), deferrable background work (WorkManager), key-value or proto storage (DataStore), file transfer (OkHttp) or cloud sync, follow that library's official documentation.

