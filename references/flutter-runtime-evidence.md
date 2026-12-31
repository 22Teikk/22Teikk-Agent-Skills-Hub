# Flutter runtime evidence

Use when `/teikk-qa`, `/teikk-ux-test` or `/teikk-e2e` needs runtime proof for a Flutter app on an emulator, simulator or device. Use only tools that are already connected: the Dart and Flutter MCP server (`dart mcp-server`), PhoneDriver MCP, Oh My Android MCP (Android targets), `flutter`/`adb` CLI. Do not install tools during QA. Tool missing or no device: report `NOT RUN` with the reason.

| Need | Tool call |
|---|---|
| Launch the build under test | Dart MCP: `list_devices`, `launch_app` (keep the returned DTD URI); CLI: `flutter run -d <device> --flavor <f>` |
| Drive a UI acceptance criterion (tap, type, scroll, wait) | Dart MCP: `flutter_driver_command` (needs `enableFlutterDriverExtension()` in a debug entry point); otherwise PhoneDriver `launch`, `tap`, `set`, `wait`, `screenshot` |
| Widget tree, layout overflow, missing `Key`/`Semantics` | Dart MCP: `widget_inspector`; Android: Oh My Android `get_ui` (sees only widgets exposed through `Semantics`) |
| Exceptions or crashes during the flow | Dart MCP: `get_runtime_errors`, `get_app_logs`; Android: Oh My Android `logcat` with `crash=true` |
| Screen-reader labels, touch targets < 48dp | Android: Oh My Android `accessibility_audit`, PhoneDriver `snapshot` with `audit`. Supplemental only, not runtime or screen-reader proof: existing widget tests with `meetsGuideline(androidTapTargetGuideline)` / `labeledTapTargetGuideline` |
| Persisted state after an action | Android debug build: Oh My Android `read_preferences` (`FlutterSharedPreferences.xml`), `query_database` (drift/sqflite file under `app_flutter/` or `databases/`) |
| Dark mode, font scale, RTL, locale | Android: Oh My Android `set_device_settings`, then re-check with `widget_inspector` or `get_ui` and `screenshot` |
| Offline, slow network, location | Android emulator: Oh My Android `set_device_settings`, `emulator_action` |
| Journey re-run after a fix | Dart MCP: `hot_reload` / `hot_restart`, then repeat the steps; final evidence comes from a fresh launch |

## Rules

- Evidence is per acceptance criterion: AC id, tool call, build/flavor, device/OS, observed result.
- Save screenshots and dumps under `.teikk/qa/<flow>/`; reference them from the report, do not paste them.
- iOS without these tools: run `flutter test integration_test/<flow>_test.dart -d <simulator>` only when the project opted into E2E (`e2e` is not `none`) and that journey already exists; otherwise report the runtime checks `NOT RUN`. Mark device-setting checks `NOT RUN` either way.
- Restore changed device settings (dark mode, font scale, RTL) and stop apps started with `launch_app` (`stop_app`) before finishing.
- Never type credentials from memory; stop and ask when a flow needs a login, payment or irreversible action.
- A screenshot with no assertion is not proof. State what on screen satisfies the criterion.
