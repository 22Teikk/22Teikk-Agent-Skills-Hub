# Getting Started with teikk-agents-skills

teikk-agents-skills works with any AI coding agent that accepts Markdown instructions. Maintained by [22Teikk](https://github.com/22Teikk).

## How Skills Work

Each skill is a Markdown file (`SKILL.md`) that describes a specific engineering workflow. When loaded into an agent's context, the agent follows the workflow — including verification steps, anti-patterns to avoid, and exit criteria.

**Skills are not reference docs.** They're step-by-step processes the agent follows.

## Quick Start (Any Agent)

### npm install (recommended)

```bash
# Latest GitHub source over HTTPS (no SSH key required)
npm install 'git+https://github.com/22Teikk/22Teikk-Agent-Skills-Hub.git#main' --save-dev
npx teikk-agents-skills init cursor    # or claude, antigravity, gemini, opencode, omp, all
```

When published to npm, use the moving latest release instead:

```bash
npm install teikk-agents-skills@latest --save-dev
npx teikk-agents-skills init cursor
```

See [npm-install.md](npm-install.md) for auto-install, update, uninstall, and `.gitignore` behavior.

### Manual: clone the repository

```bash
git clone git@github.com:22Teikk/22Teikk-Agent-Skills-Hub.git
```

### 2. Choose a skill

Browse the `core/skills/` directory (and `packs/<platform>/skills/` for platform-scoped skills). Each subdirectory contains a `SKILL.md` with:
- **When to use** — triggers that indicate this skill applies
- **Process** — step-by-step workflow
- **Verification** — how to confirm the work is done
- **Common rationalizations** — excuses the agent might use to skip steps
- **Red flags** — signs the skill is being violated

### 3. Load the skill into your agent

Copy the relevant `SKILL.md` content into your agent's system prompt, rules file, or conversation. The most common approaches:

**System prompt:** Paste the skill content at the start of the session.

**Rules file:** Add skill content to your project's rules file (CLAUDE.md, .cursorrules, etc.).

**Conversation:** Reference the skill when giving instructions: "Follow the test-driven-development process for this change."

### 4. Use the meta-skill for discovery

Start with the `using-agent-skills` skill loaded. It contains a flowchart that maps task types to the appropriate skill.

## Recommended Setup

### Minimal (Start here)

Load three essential skills into your rules file:

1. **spec-driven-development** — For defining what to build
2. **test-driven-development** — For proving it works
3. **code-review-and-quality** — For verifying quality before merge

These three cover the most critical quality gaps in AI-assisted development.

### Full Lifecycle

For comprehensive coverage, load skills by phase:

```
Starting a project:  spec-driven-development → planning-and-task-breakdown
During development:  incremental-implementation + test-driven-development
Before merge:        code-review-and-quality + security-and-hardening
Before deploy:       shipping-and-launch
```

### Context-Aware Loading

Don't load all skills at once — it wastes context. Load skills relevant to the current task:

- Working on UI? Load `android-ui-kotlin` or `android-ui-java`
- Debugging? Load `debugging-and-error-recovery`
- Setting up CI? Load `ci-cd-and-automation`

## Skill Anatomy

Every skill follows the same structure:

```
YAML frontmatter (name, description)
├── Overview — What this skill does
├── When to Use — Triggers and conditions
├── Core Process — Step-by-step workflow
├── Examples — Code samples and patterns
├── Common Rationalizations — Excuses and rebuttals
├── Red Flags — Signs the skill is being violated
└── Verification — Exit criteria checklist
```

See [skill-anatomy.md](skill-anatomy.md) for the full specification.

## Using Agents

The `agents/` directory contains pre-configured agent personas. The 7 platform-neutral ones (in `core/agents/`):

| Agent | Purpose |
|-------|---------|
| `code-reviewer.md` | Five-axis code review |
| `adversarial-reviewer.md` | Falsifies each AC — mandatory second pass at review/ship |
| `test-engineer.md` | Test strategy and writing |
| `security-auditor.md` | Vulnerability detection |
| `mobile-app-developer.md` | Native-vs-cross-platform + store readiness |
| `ui-ux-tester.md` | Exhaustive UI/UX flow testing (via `/teikk-ux-test`) |
| `value-critic.md` | "Is this worth building?" scope + over-engineering critic |

Platform packs add specialists — e.g. `android-performance-auditor.md` (App Startup / Frame Rendering audit via `/teikk-androidperf`), `kotlin-specialist.md`, `android-java-specialist.md`, `swift-expert.md`, `flutter-expert.md` — installed only for the matching `platform:`.

Load an agent definition when you need specialized review. For example, ask your coding agent to "review this change using the code-reviewer agent persona" and provide the agent definition.

## Using Commands

The `.claude/commands/` directory contains 23 slash commands for Claude Code. The lifecycle-critical ones:

| Command | Skill Invoked |
|---------|---------------|
| `/teikk-map-code-base` | map-code-base (reverse-engineer the spec from an existing codebase) |
| `/teikk-spec` | spec-driven-development |
| `/teikk-planning` | planning-and-task-breakdown |
| `/teikk-build` | incremental-implementation + test-driven-development |
| `/teikk-build auto` | planning-and-task-breakdown → incremental-implementation + test-driven-development (whole plan, one approval) |
| `/teikk-test` | test-driven-development |
| `/teikk-review` | code-review-and-quality |
| `/teikk-ship` | shipping-and-launch |
| `/teikk-androidperf` | android-performance-auditor (specialist agent, Android apps only) |

See **[workflow.md](workflow.md)** for all 24 commands grouped by phase, and **[prompting-guide.md](prompting-guide.md)** for the best prompt to give each one.

## Using References

The `references/` directory contains supplementary checklists:

| Reference | Use With |
|-----------|----------|
| `testing-patterns.md` | test-driven-development |
| `performance-checklist.md` | android-performance-auditor |
| `security-checklist.md` | security-and-hardening |
| `accessibility-checklist.md` | android-ui-kotlin / android-ui-java |

Load a reference when you need detailed patterns beyond what the skill covers.

## Spec and task artifacts

The `/teikk-spec` and `/teikk-planning` commands create working artifacts under the project's `.teikk/` directory (`.teikk/spec/SPEC.md`, `.teikk/tasks/plan.md`, `.teikk/tasks/todo.md`). Treat them as **living documents** while the work is in progress:

- `.teikk/` is gitignored by default so these stay local. If you want the human and agent to share them through version control, un-ignore the specific files (e.g. `!.teikk/spec/SPEC.md`) during development.
- Pre-3.1 projects may still have `.teikk/SPEC.md` at the root instead of `.teikk/spec/SPEC.md` — every command falls back to that path automatically, no migration required.
- Update them when scope or decisions change.
- Starting a different feature with `/teikk-spec` moves the previous spec, plan and todo to `.teikk/archive/<date>-<slug>/` and reuses the recorded stack instead of asking again. The archive is local too.
- Everything a workflow generates lives under `.teikk/` — delete that one directory to clear all artifacts.

## Tips

1. **Start with spec-driven-development** for any non-trivial work
2. **Always load test-driven-development** when writing code
3. **Don't skip verification steps** — they're the whole point
4. **Load skills selectively** — more context isn't always better
5. **Use the agents for review** — different perspectives catch different issues
