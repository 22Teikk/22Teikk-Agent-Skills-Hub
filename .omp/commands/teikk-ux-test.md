---
description: Run exhaustive UI/UX testing on a documented feature or flow via the ui-ux-tester persona
---

Read and follow `ui-ux-tester`.

Run exhaustive UI and UX testing on the target application or flow. The user may pass:
- A path to the documentation, spec section (`.teikk/spec/SPEC.md`, falling back to `.teikk/SPEC.md`), or feature description to test
- A specific flow name to isolate (default: test all documented flows)
- The application type: mobile app (mobile-mcp — iOS/Android on simulator/emulator/device) or web app (browser-automation MCP). When not passed, take it from `platform` in `.teikk/spec/PROJECT.yaml`.

Return a structured defect report with severity classification, visual evidence, and specific fix recommendations.

**Optional and slow — part of the `/teikk-qa` pass, not the core verify loop.** Not a substitute for `/teikk-test` (unit/widget) or `/teikk-e2e` (automated journey verification). Use this for human-perspective UX evaluation — spacing audits, confusing states, broken flows that automation misses.
