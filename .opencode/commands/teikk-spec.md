---
description: Start spec-driven development — write a structured specification before writing code
---

Invoke the teikk-agents-skills:spec-driven-development skill.

## Existing project state (check before writing)

Look for `.teikk/spec/SPEC.md` (legacy `.teikk/SPEC.md`), `.teikk/spec/PROJECT.yaml` and `.teikk/spec/PROJECT-MAP.md`.

- No SPEC.md: continue.
- The request revises or extends the active spec: update SPEC.md in place and append the request to REQUEST.md under a dated heading. Do not archive.
- The request is a different feature: read the old SPEC, then run `bash scripts/archive-feature.sh <kebab-slug-of-the-old-feature>`. It moves the old REQUEST, SPEC, plan, todo, phase state and ship report to `.teikk/archive/<date>-<slug>/`. `.teikk/` is gitignored, so that archive is the only copy. If the script exits non-zero, stop and report its output without writing any spec file.
- Unclear which case applies: ask once.

Reuse what is recorded instead of asking again. Take the project-level sections (Tech Stack, Architecture, Observability, Commands, Project Structure, Code Style, Boundaries) from the previous SPEC, PROJECT.yaml and PROJECT-MAP.md. Compare the recorded stack and commands with the build manifest (version catalog, `pubspec.yaml`, `Package.swift`, `package.json`) and correct what has drifted. Ask only about a value this feature changes or the manifest contradicts, and state what you inherited in one line so the user can veto it.

When nothing is recorded, surface assumptions explicitly (platform, tech stack defaults by platform per skill, observability, E2E opt-in) and ask the user to confirm or correct before writing the spec. For native vs cross-platform trade-offs, read `mobile-app-developer` first.

## Open Questions gate (hard gate — before saving)

Before saving the spec, every `## Open Questions` line must be `- [x] [q] → [resolution]` or `- [~] [q] → deferred: [reason]`. Any `- [ ]` = ask directly, one at a time with your best guess attached (same pattern as `interview-me`), before proceeding. Script-enforced via `bash scripts/check-open-questions.sh` on subsequent phases.

## Output location

After the state check above and before interpreting the request, write the user's raw request **verbatim** to `.teikk/spec/REQUEST.md` (transcription only: no cleanup, summary, or added assumptions; a revision appends). In SPEC.md, include a `## Source Request` section that quotes that artifact verbatim. Run `bash scripts/check-request-overlap.sh` before saving; a failure means the spec drifted from the request.

Save SPEC.md to `.teikk/spec/SPEC.md` (fall back to `.teikk/SPEC.md` only for older pre-3.1 projects). Read the `spec-driven-development` skill's `references/paths.md` if unsure; do not reinvent the fallback chain inline.

After writing SPEC.md, write a flat `.teikk/spec/PROJECT.yaml` if it is absent. If it exists, keep it: add missing keys and change a value only when this spec changes it. Use exactly one scalar platform representing the implementation toolchain — a Flutter app is `flutter`, not `[ios, android]`; deployment targets do not belong in this field. Do not invent values (use `generic` for domain, `none` for ci/e2e when unstated):

```yaml
name: <from Objective>
platform: <android|ios|flutter|generic>
domain: <from Objective Domain field>
ci: <from Commands section or none>
e2e: <from Testing Strategy E2E field or none>

budgets:                    # omit block for generic (non-mobile) projects
  startup_cold_ms: <platform default or spec value>
  memory_mb: <platform default or spec value>
  jank_frames: <platform default or spec value>

logging:                    # omit block for generic projects
  library: <platform default or spec value>

model_tiers:                # optional on harnesses with per-call model selection
  low: haiku
  medium: sonnet
  high: opus
  ultra: fable
```

When PROJECT.yaml was created or its `platform` changed, inspect installed tool directories (`.claude`, `.opencode`, `.omp`, `.cursor`, `.gemini`, `.agents`). If exactly one is present, run `npx teikk-agents-skills update <that-target>` so its platform pack is installed. If none or multiple are present, print the exact `npx teikk-agents-skills update <target>` command(s) and do not guess or update `all`.

Platform defaults (apply unless spec overrode them):
- Android budgets: 2000/100/5; logging: `timber` | `logcat` (discouraged)
- iOS budgets: 1500/150/5; logging: `oslog` | `cocoalumberjack`
- Flutter budgets: 2000/120/5; logging: `talker` | `logger` | `logging` | `print` (discouraged)
- Generic: omit budgets + logging blocks

Set `logging.library` to the project's existing logger when present. Where the harness supports per-call model selection, `model_tiers` is a best-effort project hint, not runtime configuration.

## Architecture decision → DECISIONS.md

If the architecture gate ran (new project, or feature with no inherited architecture), append one entry to `.teikk/DECISIONS.md` (create with header from `documentation-and-adrs` if absent). Skip if architecture was inherited.

## Generated appendices (idempotent)

For each of `.teikk/spec/QUICKSTART.md` and `.teikk/spec/WORKFLOW.md`: if absent, read the `spec-driven-development` skill's bundled `references/spec-quickstart-template.md` / `references/spec-workflow-template.md` template and write verbatim. If present, skip silently — never overwrite.
