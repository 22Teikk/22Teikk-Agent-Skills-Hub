---
name: flutter-theming
description: Build Flutter Material 3 themes. Use when editing ThemeData, ColorScheme.fromSeed (DynamicSchemeVariant), darkTheme/themeMode, ThemeExtension brand tokens, TextTheme, CardThemeData-style component themes, WidgetStateProperty, or dynamic color.
version: 1.0.0
platform: flutter
depends-on: [flutter-project-structure, flutter-state-riverpod]
---

# Flutter Theming & Material 3

## Overview

Material 3 is the default; `useMaterial3` is no longer needed. Derive the palette from one seed with `ColorScheme.fromSeed`, support dark mode via `darkTheme`/`themeMode`, put brand tokens in `ThemeExtension`, tune components with `*ThemeData` component themes, and style interaction states with `WidgetStateProperty`.

## When to Use

- Creating or editing `ThemeData` / `ColorScheme`.
- Adding dark mode or following the system theme.
- Adding brand tokens (spacing, radii, gradients, brand colors) via `ThemeExtension`.
- Styling hovered/pressed/disabled states.
- Migrating Material 2 code (`useMaterial3: false`, `background`, `surfaceVariant`, `MaterialStateProperty`).
- Tuning component defaults (cards, app bar, buttons, inputs).
- Text translation belongs to `flutter-localization`.

## Core Process

### 1. Location and construction

- Put theming in `lib/core/theme/` (`app_theme.dart`, `app_spacing.dart`, `app_colors.dart`); see `flutter-project-structure`.
- Build themes once (top-level `final`, or a class with static getters cached in fields), never inside `build()`. `ColorScheme.fromSeed` and `ThemeData` are expensive.
- Widgets read `Theme.of(context).colorScheme`, `.textTheme` and `.extension<X>()`; they do not construct colors or `TextStyle`s with raw values.

### 2. Seed color: `ColorScheme.fromSeed`

- Derive both brightnesses from the same seed so the brand survives light to dark.
- Use the generated roles (`primary`/`onPrimary`, `primaryContainer`, `surface`, `surfaceContainerLowest` to `surfaceContainerHighest`, `onSurfaceVariant`, `outline`). Override a single role only when it is wrong for the brand.
- `dynamicSchemeVariant` picks the palette algorithm: `tonalSpot` (default), `fidelity` (stay close to the seed), `vibrant`, `expressive`, `monochrome`, `neutral`, `content`, `rainbow`, `fruitSalad`. Use `fidelity` when a vivid brand seed gets muted.

```dart
const _brandSeed = Color(0xFF6750A4);

final _lightScheme = ColorScheme.fromSeed(seedColor: _brandSeed);
final _darkScheme = ColorScheme.fromSeed(
  seedColor: _brandSeed,
  brightness: Brightness.dark,
);
```

If a brand color must be exact (not tonally mapped), pass it as a `ThemeExtension` token or use `copyWith` on that role.

### 3. Wire `MaterialApp`

- Pass `theme`, `darkTheme` and `themeMode`. `ThemeMode.system` follows the OS; a `darkTheme` alone does nothing when `themeMode` is `light`.
- Make `themeMode` user-overridable only when the app has an appearance setting, and persist it. Its state lives in the project's state layer (a Cubit in BLoC projects), not in a widget.

```dart
MaterialApp(
  theme: AppTheme.light,
  darkTheme: AppTheme.dark,
  themeMode: ThemeMode.system,
)
```

### 4. Reading brightness

- Use `Theme.of(context).brightness` for decisions about what the widgets render (assets, custom painting).
- Use `MediaQuery.platformBrightnessOf(context)` only when you need the raw OS value; it rebuilds the caller when the OS setting changes.

### 5. Brand tokens: `ThemeExtension<T>`

- Anything outside the M3 roles (spacing, radii, gradients, brand colors) goes in a `ThemeExtension<T>` subclass with a `const` constructor, `copyWith` and `lerp`. Without a real `lerp`, animated theme changes snap instead of interpolating.
- Register in `ThemeData(extensions: [...])`; read with `Theme.of(context).extension<AppSpacing>()!`. Give the extension a static accessor to avoid repeating the `!`.
- Provide a value in both `theme` and `darkTheme` when colors differ.

```dart
import 'dart:ui' show lerpDouble;

@immutable
class AppSpacing extends ThemeExtension<AppSpacing> {
  const AppSpacing({required this.sm, required this.md, required this.lg});
  final double sm, md, lg;

  static AppSpacing of(BuildContext context) =>
      Theme.of(context).extension<AppSpacing>()!;

  @override
  AppSpacing copyWith({double? sm, double? md, double? lg}) =>
      AppSpacing(sm: sm ?? this.sm, md: md ?? this.md, lg: lg ?? this.lg);

  @override
  AppSpacing lerp(AppSpacing? other, double t) => other == null
      ? this
      : AppSpacing(
          sm: lerpDouble(sm, other.sm, t)!,
          md: lerpDouble(md, other.md, t)!,
          lg: lerpDouble(lg, other.lg, t)!,
        );
}

ThemeData(extensions: const [AppSpacing(sm: 8, md: 16, lg: 24)]);
```

### 6. Typography: `TextTheme`

- Widgets use named M3 styles: `displayLarge/Medium/Small`, `headlineLarge/Medium/Small`, `titleLarge/Medium/Small`, `bodyLarge/Medium/Small`, `labelLarge/Medium/Small`. Components read specific roles, so keep all of them.
- Set the family with `ThemeData(fontFamily: ...)`, then adjust roles on the resulting `textTheme` with `copyWith`. Do this per brightness so text colors follow the scheme.
- Using `google_fonts`: `GoogleFonts.poppinsTextTheme(base.textTheme)`.

```dart
ThemeData _build(ColorScheme scheme) {
  final base = ThemeData(colorScheme: scheme, fontFamily: 'Poppins');
  return base.copyWith(
    textTheme: base.textTheme.copyWith(
      headlineMedium: base.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w600),
    ),
  );
}
```

### 7. Component themes

- Component themes set one Material component's defaults app-wide. The data classes use the `*ThemeData` name: `CardThemeData`, `DialogThemeData`, `TabBarThemeData`, `AppBarThemeData`, `InputDecorationThemeData`. The `ThemeData` parameters keep their names (`cardTheme`, `dialogTheme`, `tabBarTheme`, `appBarTheme`, `inputDecorationTheme`); passing the old `CardTheme`-style class is deprecated. Button themes (`FilledButtonThemeData`, `ElevatedButtonThemeData`, ...) always had that name.
- Precedence: widget constructor arg, then nearest `Theme`/component theme override, then `ThemeData`. Use constructor args for one-offs and component themes for defaults.
- Define a style once in the component theme rather than repeating a `BoxDecoration`/`BorderRadius` per widget.

```dart
ThemeData(
  colorScheme: _lightScheme,
  cardTheme: CardThemeData(
    elevation: 0,
    color: _lightScheme.surfaceContainerLow,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
  ),
  appBarTheme: AppBarThemeData(
    backgroundColor: _lightScheme.surface,
    scrolledUnderElevation: 0,
  ),
)
```

### 8. Fixed seed vs dynamic color

- Fixed `fromSeed` is the default: same palette on every platform, golden-testable.
- Material You (Android wallpaper) is opt-in. With the `dynamic_color` package, use the scheme it provides, falling back to the fixed seed. Pick one strategy per app; do not toggle it at runtime.

```dart
DynamicColorBuilder(
  builder: (lightDynamic, darkDynamic) => MaterialApp(
    theme: _build(lightDynamic ?? _lightScheme),
    darkTheme: _build(darkDynamic ?? _darkScheme),
  ),
)
```

### 9. Widget states: `WidgetStateProperty`

- `WidgetStateProperty` / `WidgetState` replace `MaterialStateProperty` / `MaterialState`. Use them in `ButtonStyle`, input and other component styles.
- For a simple per-state pair use `WidgetStatePropertyAll(value)` or `WidgetStateProperty.fromMap({WidgetState.disabled: a, WidgetState.any: b})`. Cover at least `disabled` and `pressed`.

```dart
ButtonStyle(
  backgroundColor: WidgetStateProperty.resolveWith((states) {
    if (states.contains(WidgetState.disabled)) return scheme.onSurface.withValues(alpha: 0.12);
    if (states.contains(WidgetState.pressed)) return scheme.primaryContainer;
    return scheme.primary;
  }),
)
```

## Red Flags

- `useMaterial3` in new code.
- `ColorScheme.background`, `onBackground`, `surfaceVariant`, `Color.withOpacity` (use `surface`, `onSurface`, `surfaceContainer*`, `withValues(alpha:)`).
- `MaterialStateProperty` / `MaterialState` in new code.
- Hardcoded `Color(0xFF...)`, `Colors.xxx` or raw-size `TextStyle` in widgets instead of the theme.
- `ThemeData(...)` or `ColorScheme.fromSeed(...)` constructed inside `build()`.
- A `ThemeExtension` missing `copyWith` or `lerp`, or with a non-const constructor.
- `darkTheme` set while `themeMode` is `light`.
- Old component theme classes (`CardTheme`, `DialogTheme`, `TabBarTheme`, `AppBarTheme`, `InputDecorationTheme`) passed to `ThemeData`.
- Dynamic color and a fixed seed mixed behind a runtime flag.

## Verification

- [ ] `MaterialApp` wires `theme`, `darkTheme` and `themeMode` when dark mode is required.
- [ ] Both brightnesses derive from the same seed; no `useMaterial3` flag.
- [ ] No deprecated roles, `MaterialStateProperty` or old component theme classes.
- [ ] Brand tokens live in `ThemeExtension`s with `const` constructors, `copyWith` and `lerp`.
- [ ] Themes are built once, not in `build()`.
- [ ] Text uses `textTheme` named styles; colors come from `colorScheme`.
- [ ] State-dependent styles cover `disabled` and `pressed`.
- [ ] `flutter analyze` shows no theme deprecation warnings and `flutter test` passes.

## Related

- `flutter-ui` — widgets read this theme via `Theme.of(context)`.
- `flutter-project-structure` — theming lives in `lib/core/theme/`, outside features.
- `flutter-state-bloc` — a persisted `ThemeMode` setting belongs in a Cubit (a Notifier in Riverpod projects, see `flutter-state-riverpod`).
