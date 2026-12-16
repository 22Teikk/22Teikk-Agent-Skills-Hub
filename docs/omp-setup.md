# Oh My Pi (omp) Setup

Teikk installs commands, skills and personas for **Oh My Pi (`omp`)**. Matching command names do not imply matching behavior. Installer tests check files and updates, not runtime discovery or invocation. OMP does not install the Claude lifecycle hooks. `/teikk-machine-audit` is Claude-only; use `/teikk-doctor` for project setup.

## Overview

Oh My Pi discovers project **commands**, **skills**, and **agents** from `.omp/`. The installer writes all three:

| What | Where (installed project) | Discovery |
|------|---------------------------|-----------|
| Slash commands | `.omp/commands/*.md` (24, markdown + YAML frontmatter) | `/teikk-spec`, `/teikk-build`, … register as real commands |
| Skills | `.omp/skills/<skill>/SKILL.md` (physically copied; each skill bundles its `references/`) | resolved by name via harness / tools |
| Agents | `.omp/agents/*.md` (physically copied) | persona definitions for specialized agents |
| Shared scripts | `scripts/` (e.g. `benchmark.js`, `rollback.sh`, `decisions.js`) | CLI helpers executable directly in-project |

Commands direct OMP to installed skills. Agent selection and model roles (`modelRoles`) are controlled by the operator; portable personas do not set OMP models. Enforce tool restrictions with OMP `tools` and MCP restrictions separately with `mcp`. A persona saying “read-only” does not enforce either restriction.

---

## Installation

Run these commands from the root of the consuming project:

```bash
cd /absolute/path/to/your-project
```

### 1. Declare Platform (Optional)

Declare the platform before initialization if targeting a mobile platform:

```bash
mkdir -p .teikk/spec
printf 'platform: android\n' > .teikk/spec/PROJECT.yaml
```

Use `platform: ios` or `platform: flutter` for those stacks. For non-mobile (backend, web, CLI, generic), omit `platform:` or omit the file entirely (core-only skills will be installed).

### 2. Install Package & Initialize Target

Install the latest GitHub source over HTTPS:

```bash
npm install \
  'git+https://github.com/22Teikk/22Teikk-Agent-Skills-Hub.git#main' \
  --save-dev
npx teikk-agents-skills init omp
```

When published to npm:

```bash
npm install teikk-agents-skills@latest --save-dev
npx teikk-agents-skills init omp
```

### 3. Auto-install on `npm install` (Recommended)

Add this configuration to your project's `package.json` so future `npm install` runs initialize the target automatically:

```json
{
  "devDependencies": {
    "teikk-agents-skills": "latest"
  },
  "teikk-agents-skills": {
    "target": "omp"
  }
}
```

---

## Workspace Structure

After running `init omp`, your project will have:

```text
your-project/
├── .omp/
│   ├── commands/
│   │   ├── teikk-spec.md
│   │   ├── teikk-planning.md
│   │   ├── teikk-build.md
│   │   ├── teikk-test.md
│   │   ├── teikk-review.md
│   │   ├── teikk-ship.md
│   │   └── ... (24 commands total)
│   ├── skills/
│   │   ├── spec-driven-development/
│   │   │   ├── SKILL.md
│   │   │   └── references/
│   │   └── ... (all core + platform skills)
│   └── agents/
│       ├── code-reviewer.md
│       ├── adversarial-reviewer.md
│       ├── security-auditor.md
│       └── ... (personas)
├── scripts/
│   ├── benchmark.js
│   ├── rollback.sh
│   ├── decisions.js
│   └── ...
└── .gitignore  (includes managed .omp/ and .teikk/ ignore block)
```

---

## How It Works

### 1. Slash Commands

All 24 slash commands live in `.omp/commands/*.md`. Each file contains YAML frontmatter (`description`) and the execution prompt:

```markdown
---
description: Spec-driven development — define what to build before building it
---

Follow the spec-driven development process...
```

### 2. Full Engineering Lifecycle

| Phase | Commands | Primary Skills |
|-------|----------|----------------|
| **Define** | `/teikk-interview`, `/teikk-idea`, `/teikk-spec`, `/teikk-map-code-base` | `spec-driven-development`, `idea-refine`, `interview-me` |
| **Plan** | `/teikk-planning` | `planning-and-task-breakdown` |
| **Build** | `/teikk-build`, `/teikk-quick-implement`, `/teikk-android-setup`, `/teikk-ios-setup`, `/teikk-flutter-setup` | `incremental-implementation`, `test-driven-development`; `deterministic-checks-setup` for Foundation |
| **Verify** | `/teikk-test` | `test-driven-development`, `debugging-and-error-recovery` |
| **Review** | `/teikk-review`, `/teikk-code-simplify` | `code-review-and-quality`, `code-simplification` |
| **Ship** | `/teikk-ship`, `/teikk-ci`, `/teikk-docs` | `shipping-and-launch`, `ci-cd-and-automation` |
| **QA** | `/teikk-qa`, `/teikk-e2e`, `/teikk-ux-test` | Platform-matched E2E runner (opt-in), `ui-ux-tester` |
| **Diagnostics** | `/teikk-doctor` | Project health |

- Use `/teikk-quick-implement` for one clear, bounded change. It runs inline with scoped checks, does not require a new plan and does not automatically ship or commit. Use the planned workflow for high-risk or unclear work.
- `/teikk-build auto` runs ready tasks inline. `ultra` batches declared, dependency-free, disjoint waves only with native filesystem isolation; otherwise it runs sequentially. Both honor the Foundation and phase gates.
- `/teikk-review` selects lanes by risk. `/teikk-ship` still requires constructive and independent adversarial evidence at every production risk tier. Reuse only evidence matching a clean snapshot, acceptance inputs, scope, risk and environment. See the [OMP routing rules](../references/omp-workflow-routing.md).

---

## Verification

After installation, verify the setup:

```bash
find .omp/commands -maxdepth 1 -name '*.md' | wc -l   # Expect: 24
find .omp/skills -name SKILL.md | wc -l              # Count depends on selected platform packs
find .omp/agents -maxdepth 1 -name '*.md' | wc -l    # Expect: 7+ (core + platform)
```

File counts check installation only. To smoke-test discovery, run `/teikk-doctor` in OMP and inspect `.teikk/DOCTOR.md`. A doctor report does not prove review workers or QA ran.

### Runtime audit (maintainers)

`scripts/audit-omp.js` compares two checkouts of this repo against a real `omp` run. Live runs cost money (each run is capped at `--max-cost 0.50`).

```bash
node scripts/audit-omp.js static --root .                 # command/persona counts only, no model
node scripts/audit-omp.js --self-test                     # offline unit checks of the grader
node scripts/audit-omp.js live --model <selector> --base <dir> [--candidate <dir>] --out <empty-dir>
```

`live` needs `--model <provider/id>` (or `TEIKK_OMP_MODEL`); it runs in an isolated profile and records `omp --version` and the model in `runtime.json`. If the model lives in your own `models.yml`, set `TEIKK_OMP_MODELS_FILE=<path>`; the file is copied into the temporary profile (it may contain an API key) and deleted when the run ends. `TEIKK_OMP_PROVIDER_EXTENSION` loads a provider extension when the model needs one.

To update after framework releases:

```bash
npx teikk-agents-skills update omp
```

To cleanly uninstall:

```bash
npx teikk-agents-skills uninstall
npm uninstall teikk-agents-skills
```
