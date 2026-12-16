# Diagnostics — health checks & troubleshooting

Both commands are **standalone, opt-in, not part of the core DEFINE→SHIP workflow**. Run them when you need a health check or debugging. Together they form a troubleshooting toolkit for the two layers: your **project setup** (doctor) and your **Claude Code environment** (machine-audit).

## `/teikk-doctor` — Project setup audit

Audits the **agent-skills workflow health** in your project. The command runs `node scripts/doctor.js` (installed with the other shared scripts), which writes `.teikk/DOCTOR.md` with a pass/warn/fail checklist and exits 1 only on a failed check. It also works standalone in CI.

**Checks:**
1. Gitignore — `.teikk/` in managed block ✓/✗
2. Manifest — `.teikk-agents-skills.json` present and valid ✓/✗
3. Spec and project config — `.teikk/spec/SPEC.md` and `.teikk/spec/PROJECT.yaml`, with legacy root-level `.teikk/` fallbacks; checks structure, platform pack, command declarations and open questions.
4. Workflow files — decisions log, `plan.md` and `todo.md` as applicable.
5. Tooling — Android `mobile-mcp` configuration and opted-in E2E runner availability. Availability is not proof of a test run.
6. Git tree — clean or dirty (informational).

**Run when:**
- Project feels broken or workflow output is missing
- You just installed agent-skills and want to verify setup
- MCP servers are failing or E2E tests won't run
- Before sharing the project with someone else

**Output:** `.teikk/DOCTOR.md` (pass/warn/fail table + next-action recommendations)

## `/teikk-machine-audit` — Claude Code environment audit

Diagnoses your **Claude Code configuration and performance**. Run this when a session feels slow or expensive and you want to rule out workflow overhead.

**Checks:**
- `.claude/settings.json` and `.claude/settings.local.json` (permissions, hooks, MCP servers)
- MCP server health and connectivity
- Global hooks (are they causing slowdowns?)
- Token/cost instrumentation (is telemetry running?)
- Cache state and memory usage
- Known performance bottlenecks in your config

**Run when:**
- Sessions feel unusually slow or expensive
- MCP servers are timing out or disconnecting
- You suspect a misconfigured hook or permission is causing issues
- Switching to a new machine or Claude Code version
- Before opening a support ticket (rules out workflow as root cause)

**Output:** Detailed environment report with recommendations for improvements

---

## Using both together

**Typical troubleshooting flow:**

1. Something feels wrong → Run `/teikk-doctor` first (quick project-level check)
2. Still stuck on Claude Code → Run `/teikk-machine-audit` for environment checks. On other harnesses, use their own diagnostics.
3. Use findings to narrow the cause. A green report does not rule out an environment or workflow issue.

**In a new project:**

```
npm install teikk-agents-skills
npx teikk-agents-skills init claude
/teikk-doctor        ← verify install succeeded
/teikk-machine-audit ← verify your Claude Code is healthy
/teikk-spec          ← now you're ready to start
```

---

← Back to [README](../README.md) · Related: [workflow.md](workflow.md) · [framework-internals.md](framework-internals.md)
