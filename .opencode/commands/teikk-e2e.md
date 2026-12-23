---
description: Write and verify E2E tests for critical user journeys (opt-in). Platform-aware: Maestro (Android), XCUITest (iOS), integration_test (Flutter).
---

**Opt-in only.** Run only a platform-matched strategy declared in SPEC or explicitly requested. `E2E: none`, missing opt-in, unknown platform or mismatch → `NOT RUN` with reason. Do not substitute another platform's runner.

Read `platform` and `e2e` from `.teikk/spec/PROJECT.yaml` (fall back to `.teikk/PROJECT.yaml`). Use the SPEC (`.teikk/spec/SPEC.md`, fall back to `.teikk/SPEC.md`) for the `E2E:` flows, and for platform and opt-in when PROJECT.yaml is absent. Then route to the matching skill/persona:

| Platform | E2E value | Skill / persona |
|----------|-----------|-----------------|
| Android | `Maestro` | `android-e2e-maestro` |
| iOS | `XCUITest` | `swift-expert` |
| Flutter | `integration_test` | `flutter-e2e` |

Read and follow the platform-matched E2E skill from the routing table: Android/Maestro → `android-e2e-maestro`; iOS/XCUITest → `swift-expert`; Flutter/integration_test → `flutter-e2e`.

Reuse the project runner and identifiers; do not install a runner or dependency just to verify. Write a flow only when requested. `all` runs existing flows only. Default commands: `maestro test <flow>.yaml`, `flutter test integration_test/<test>.dart`, or the XCUITest command below.

For XCUITest use the CI workspace/project and shared scheme, checked with `xcodebuild -list`. Use the CI destination if available; otherwise select the first available iOS Simulator with a real ID from `xcodebuild -showdestinations -scheme <Scheme>`. Run `xcodebuild test -scheme <Scheme> -destination 'platform=iOS Simulator,id=<UDID>'` with the actual scheme and ID, including the repo's `-workspace` or `-project` where applicable. Do not run with placeholder values.

If runner, scheme, flow or destination is unavailable, report `NOT RUN (<reason>)` and the verify command. Report AC, file, command, actual build/device/OS and result. Use real hardware for camera, Bluetooth or sensors when simulators cannot represent the flow.

## Arguments

- No args — user describes journey, or pick next flow from plan/SPEC `E2E` section
- Flow name — write/update that specific flow file
- `all` — run all existing E2E flows for the detected platform without writing new files

Do not invoke during `/teikk-build` unless the active plan task explicitly says E2E.
