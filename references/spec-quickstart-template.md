# teikk-agents-skills — Quick Start

## Workflow

```
DEFINE → PLAN → BUILD → VERIFY → REVIEW → SHIP
/teikk-spec  /teikk-planning  /teikk-build  /teikk-test  /teikk-review  /teikk-ship
```

After `/teikk-spec` or `/teikk-map-code-base`, your next command is `/teikk-planning`.

## What is `.teikk/`?

All workflow outputs live here — spec (`spec/`), tasks, ideas, ADRs, decisions log, E2E flows, hook caches. It is gitignored automatically on install. Do not commit it; do not edit files in it by hand unless instructed.

- `.teikk/spec/` — everything from `/teikk-spec` or `/teikk-map-code-base` (SPEC.md, PROJECT.yaml, QUICKSTART.md, WORKFLOW.md, and PROJECT-MAP.md for a mapped codebase), grouped in one folder
- `.teikk/archive/<date>-<slug>/` — the previous feature's request, spec, plan and todo. `/teikk-spec` moves them here when you start a different feature, and reuses the recorded stack instead of asking again.
- `.teikk/DECISIONS.md` — append-only log of significant implemented decisions (architecture choices, hard-to-reverse trade-offs). Written via `/teikk-docs`; see the `documentation-and-adrs` skill.

## What to commit

- Commit `.teikk-agents-skills.json` — this is your install manifest (version, targets, owned files list).
- Do not commit `.teikk/` — it is gitignored by the installer, so the archive is local too.

## MCP servers

`/teikk-qa` requires the `mobile-mcp` MCP server for UI/UX testing on iOS simulators and Android emulators. Install it separately; without it, Stage 2 of `/teikk-qa` cannot take screenshots or drive the device. All other commands work without any MCP server.

## Command reference

| Command | When to use |
|---------|-------------|
| `/teikk-spec` | Start here — write the spec before any code; also starts the next feature |
| `/teikk-map-code-base` | Existing codebase — reverse-engineer the spec from the code |
| `/teikk-planning` | Break the spec into tasks with acceptance criteria |
| `/teikk-build` | Implement one task (TDD: red → green → commit) |
| `/teikk-test` | Run the full test suite and fix failures |
| `/teikk-review` | Five-axis code review + adversarial pass |
| `/teikk-ship` | Pre-launch checklist — produces a go/no-go verdict |
| `/teikk-qa` | Deep QA with E2E + UI/UX testing (opt-in, slow) |
| `/teikk-docs` | Write or update ADRs and README |
| `/teikk-idea` | Refine a rough concept before speccing it |
