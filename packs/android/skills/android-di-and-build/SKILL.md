---
name: android-di-and-build
description: Configures Android dependency injection and build environments. Use when setting up Hilt injection, editing Gradle Kotlin DSL (KTS) build scripts, or adding libraries to the Version Catalog. For CI use `deterministic-checks-setup` (`/teikk-ci`).
version: 1.0.0
platform: android
---

# Android Dependency Injection and Build Configuration

## Overview

Standardize build scripts and dependency management. Configure type-safe, compile-time checked dependency injection using Hilt and maintain builds via Gradle KTS and Version Catalog. CI is owned by `deterministic-checks-setup` (`/teikk-ci`). AGP major upgrades and R8 tuning are covered by the official Google skills `agp-9-upgrade`, `r8-analyzer` and `r8-optimization-workflow` (install: `android skills add <id>`).

## When to Use

- Use when configuring or modifying Dependency Injection (Hilt) bindings, modules, scopes, or entry points.
- Use when adding, updating, or removing dependencies in the Version Catalog (`libs.versions.toml`).
- Use when configuring Gradle build scripts (`build.gradle.kts` files).
- For CI workflows use `deterministic-checks-setup` (`/teikk-ci`); for AGP 9 migration use `agp-9-upgrade`; for shrinking/keep rules use `r8-analyzer` or `r8-optimization-workflow`.

## Core Process

### 1. Dependency Injection with Hilt
- **Application Class**: Annotate it with `@HiltAndroidApp`; Hilt's code generation starts there.
- **Activities & Fragments**: Annotate those that receive injection with `@AndroidEntryPoint`.
- **Hilt Modules**: Use `@Module` and specify the scope with `@InstallIn` (e.g. `SingletonComponent::class`, `ActivityComponent::class`).
- **Injecting ViewModels**: Use `@HiltViewModel` on ViewModels and `@Inject constructor` for parameters.

```kotlin
@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {

    @Provides
    @Singleton
    fun provideOkHttpClient(): OkHttpClient {
        return OkHttpClient.Builder()
            .addInterceptor(HttpLoggingInterceptor().setLevel(HttpLoggingInterceptor.Level.BODY))
            .build()
    }

    @Provides
    @Singleton
    fun provideRetrofit(okHttpClient: OkHttpClient): Retrofit {
        return Retrofit.Builder()
            .baseUrl("https://api.example.com/")
            .client(okHttpClient)
            .addConverterFactory(Json.asConverterFactory("application/json".toMediaType()))
            .build()
    }
}
```

### 2. Dependency Management with Version Catalog
- Define all plugins and library dependencies inside `gradle/libs.versions.toml`.

> Keep the versions already in the project's catalog. For a new project or library, resolve the current stable version at setup time from its release notes or Maven repository.

```toml
# gradle/libs.versions.toml
[versions]
ktx = "<current-stable>"
hilt = "<current-stable>"
ksp = "<current-stable>"
retrofit = "<current-stable>"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "ktx" }
hilt-android = { group = "com.google.dagger", name = "hilt-android", version.ref = "hilt" }
hilt-compiler = { group = "com.google.dagger", name = "hilt-compiler", version.ref = "hilt" }
retrofit-core = { group = "com.squareup.retrofit2", name = "retrofit", version.ref = "retrofit" }

[plugins]
hilt = { id = "com.google.dagger.hilt.android", version.ref = "hilt" }
ksp = { id = "com.google.devtools.ksp", version.ref = "ksp" }
```

- Consume dependencies in `app/build.gradle.kts`:

```kotlin
// app/build.gradle.kts
plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)   // only below AGP 9; AGP 9 has built-in Kotlin
    alias(libs.plugins.ksp)
    alias(libs.plugins.hilt)
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.hilt.android)
    ksp(libs.hilt.compiler)              // kapt is in maintenance mode; keep it only for processors without KSP support
    implementation(libs.retrofit.core)
}
```

### 3. CI
- Run `/teikk-ci` (skill `deterministic-checks-setup`) to derive the CI workflow from the project's proven local build/lint/test commands. Do not hand-write a workflow here.

## Red Flags

- Hardcoded library version strings in any `build.gradle.kts` files (not using version catalogs).
- Activities or Fragments missing `@AndroidEntryPoint` while attempting to inject dependencies.
- Committing `local.properties` or release `.keystore` / `.jks` files to git.
- Mixing annotation processors (e.g. using both `kapt` and `ksp` for the same library redundantly).
- Hardcoded release build keys and aliases inside the `android.signingConfigs` Gradle block (even a private repository can leak; read them from `local.properties` or environment variables).

## Verification

- [ ] Gradle build runs successfully without warnings or errors: `./gradlew assembleDebug`.
- [ ] Centralized Version Catalog is used for all dependency definitions.
- [ ] Hilt compiler completes with no dependency cycle errors.
- [ ] Signing passwords and paths are loaded from local properties, not committed to git.
- [ ] If CI exists, it runs the same build/lint/test commands as the local gates (see `/teikk-ci`).
