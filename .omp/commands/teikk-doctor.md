---
description: Audit the agent-skills project setup and write a health report to .teikk/DOCTOR.md
---

No skill invocation needed — this command runs a deterministic script.

Run `node scripts/doctor.js` from the project root. It runs the setup checks (gitignore block, manifest, SPEC structure, PROJECT.yaml and platform pack, Commands contract, Open Questions, decisions log, Android device MCP, E2E tooling, task files, git tree), writes `.teikk/DOCTOR.md` and prints the table. It exits 1 only when a check fails; warnings are informational.

If `scripts/doctor.js` is missing, run `npx teikk-agents-skills update` to restore it, then rerun.

After it finishes, explain each ⚠ and ✗ row in plain terms with the fix from the report's Next Actions. Do not edit project files to turn a row green, and do not re-derive results by hand: the script output is the source of truth. A passing report proves setup only, not that review workers, builds or QA ran.
