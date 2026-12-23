---
description: Set up or modify CI/CD pipelines and quality gates
---

Invoke the teikk-agents-skills:ci-cd-and-automation skill.

Use when wiring remote CI (including during Foundation) or changing deploy automation. Read `ci` in `.teikk/spec/PROJECT.yaml` and the SPEC `## Commands` for the provider and the checks before asking the user. Reuse the deterministic checks proven locally; if they are missing, set them up first with the `deterministic-checks-setup` skill. For Android DI/build conventions, cross-check `android-di-and-build`.

Deliverables:
- PR/MR pipeline runs the same committed repo-native lint, compile/build, separate type check if applicable, and test commands on a clean checkout. Do not depend on local `.teikk/` files.
- Failures are actionable and block merge on the target branch. Do not make required checks optional or skip them via workflow path filters. Include `merge_group` if GitHub merge queue is enabled. On GitLab, use MR pipelines and require a successful pipeline.
- Feature flags for incomplete features where applicable.

Verify config locally or via dry-run before committing. Verify required checks on the remote before reporting merge enforcement; if unavailable, report it as unverified separately from local checks.
