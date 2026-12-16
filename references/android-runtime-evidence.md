# Android runtime evidence

Use when `/teikk-qa`, `/teikk-ux-test` or `/teikk-e2e` needs runtime proof on an emulator or device. Use only tools that are already connected (PhoneDriver MCP, Oh My Android MCP, `adb`); do not install tools during QA. Tool missing or no device: report `NOT RUN` with the reason.

| Need | Tool call |
|---|---|
| Drive a UI acceptance criterion (tap, type, scroll, wait) | PhoneDriver: `launch`, `snapshot`, `tap`, `set`, `wait`; capture `screenshot` after the final step |
| Layout sizes, overlaps, off-screen elements (dp) | Oh My Android: `get_ui` |
| Crash or ANR during the flow | Oh My Android: `logcat` with `crash=true`; PhoneDriver: `logs` |
| TalkBack order, missing labels, touch targets < 48dp | Oh My Android: `accessibility_audit`; PhoneDriver: `snapshot` with `audit` |
| Persisted state (prefs, Room) after an action | Oh My Android: `read_preferences`, `query_database` (debuggable build only) |
| Dark mode, font scale, RTL, locale | Oh My Android: `set_device_settings`; re-run `get_ui` and `screenshot` |
| Offline, slow network, location, incoming call | Oh My Android: `set_device_settings`, `emulator_action` |

## Rules

- Evidence is per acceptance criterion: AC id, tool call, build/device/OS, observed result.
- Save screenshots and dumps under `.teikk/qa/<flow>/`; reference them from the report, do not paste them.
- Restore changed device settings (dark mode, font scale, RTL) before finishing.
- Never type credentials from memory; stop and ask when a flow needs a login, payment or irreversible action.
- A screenshot with no assertion is not proof. State what on screen satisfies the criterion.
