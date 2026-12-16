---
description: Conduct a five-axis code review — correctness, readability, architecture, security, performance
---

Read `code-review-and-quality` and its bundled `references/omp-workflow-routing.md`. Read the project domain (PROJECT.yaml or SPEC fallback), the bundled domain guardrails, the authoritative REQUEST when present, and the selected task/phase ACs. Use documented `.teikk` paths and fallbacks. Do not update todo or fix source during review.

Establish the requested base and diff. For phase work, use its recorded `startSha` or verified build history, include committed, staged, unstaged and relevant untracked changes, and never approve an empty or unidentified scope. Compare findings to the base. Route by actual impact per the reference; provide the five axes to the constructive reviewer. Independent adversarial review must not see constructive conclusions before reporting; dispatch lanes per the reference's "Lane dispatch" (blind inputs, patch via `local://`, isolated execution lanes). Report check results, findings at `file:line` with actionable fixes, AC verdicts and lane outcomes. Permit zero findings. If required evidence is absent, report `UNPROVEN`, not approval. Record reusable proof for the reviewed scope only if the reference permits it.
