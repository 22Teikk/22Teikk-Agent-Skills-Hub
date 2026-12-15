# Teikk Agent Skills Hub

This repo maintains the `teikk-agents-skills` installer and workflows. Root `AGENTS.md` and `CLAUDE.md` are contributor instructions, not installed into consumer projects. Consumer routing uses `/teikk-*` commands, skill descriptions, or the opt-in `using-agent-skills` skill.

## Where to edit

- `core/skills/` and `core/agents/`: platform-neutral skills and personas. `packs/<platform>/` adds platform-specific ones.
- `commands/teikk-*.toml`: canonical command prompts. Edit these, then run `npm run sync`; do not hand-edit generated host commands. OMP uses `.omp/commands/`; Claude Code uses `.claude/commands/`.
- `lib/targets.js` and `lib/install.js`: install targets and copy logic. Keep installs additive, idempotent and self-contained; never overwrite unrelated user config or install a whole host config directory in place of selected paths.
- `hooks/`, `scripts/` and `references/`: workflow checks, tooling and supporting material. [README.md](README.md) maps the rest of the repo.

## Route the task

- If the user names a command, follow its prompt. Otherwise match the intent to the relevant skill and load its `SKILL.md` before acting. Use the host's skill loader when available; otherwise read the source. Load only relevant skills, personas and references.
- Use `context-engineering` for agent rules, `spec-driven-development` for new features or significant behavior changes, `planning-and-task-breakdown` for approved specs, `incremental-implementation` and `test-driven-development` for code, and `code-review-and-quality` for review. See the [workflow guide](docs/workflow.md) and [OMP setup](docs/omp-setup.md) for phase and command routing. Do not force the full product lifecycle onto a scoped contributor edit.
- Before applying a mobile skill or persona, read `platform:` in `.teikk/spec/PROJECT.yaml` (legacy: `.teikk/PROJECT.yaml`). Use only the matching pack for `android`, `ios` or `flutter`. Missing, `generic` or non-mobile: core only. On Android, reuse the existing stack; for new setup, follow the pack defaults for Hilt, Timber and Gradle Version Catalog.
- Keep changes scoped. Reuse existing checks and patterns, remove only what the change makes obsolete, and ask only about ambiguity that affects behavior or risk. Define success by checks you can run.

## Workflow gates

- **Specify:** No unresolved `- [ ]` in `## Open Questions`. Planning and build recheck with `bash scripts/check-open-questions.sh`; older installs without the script use the skill's manual gate. Keep spec artifacts under `.teikk/spec/` (legacy SPEC: `.teikk/SPEC.md`) and workflow output under `.teikk/`. `.teikk/DECISIONS.md` is append-only; only `/teikk-docs` or the spec architecture gate writes significant decisions there.
- **Foundation:** Reuse proven build, lint, type and test checks. If required checks are missing or unproven, run `deterministic-checks-setup` in Phase 0 before feature slices, even for `generic`. Do not wait for CI. Record the applicable commands in `SPEC.md` and run the declared gates at phase exit.
- **Verify and QA:** Keep the build/test loop focused. E2E and UI/UX QA are opt-in via `/teikk-qa`, `/teikk-e2e` or `/teikk-ux-test`, not part of `/teikk-build` or `/teikk-test`.
- **Review and ship:** Load the review skill's domain guardrails using `PROJECT.yaml`'s `domain` (fallback: SPEC `Domain:` if no project file exists). `/teikk-ship` requires behavioral test evidence for every required acceptance criterion; mocks alone, boilerplate and label-only assertions do not count. `FAIL`, `UNPROVEN`, a safety blocker, or `REFUTED` means `NO-GO`. Production also requires independent adversarial review.
- **Orchestration:** The user or top-level command owns sequencing. Personas may invoke skills, not other personas. For multi-persona review, fan out independently and merge evidence; a constructive pass cannot override a demonstrated refutation. See the [persona guide](core/agents/README.md) and [orchestration patterns](references/orchestration-patterns.md).

## Author and verify

- Put `SKILL.md` in `core/skills/<name>/` or `packs/<platform>/skills/<name>/`. Match the kebab-case directory in YAML `name`; give `description` concrete triggers. Write an actionable workflow with verifiable exit criteria, not general advice. Keep the skill under 500 lines and link directly to on-demand references. Add runnable helpers only when needed. See [Skill Anatomy](docs/skill-anatomy.md).
- Run `npm run validate` for skill structure, command parity, references and registry. Run focused tests for affected runtime behavior, such as `node scripts/test-install.js` for installer changes or `node scripts/test-phase-checks.js` for phase checks. Report what ran and any limits.
