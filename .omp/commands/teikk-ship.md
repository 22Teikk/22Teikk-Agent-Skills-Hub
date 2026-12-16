---
description: Verify release evidence and synthesize a go/no-go decision
---

Read `shipping-and-launch`, its bundled `references/ship-decision-template.md`, and `code-review-and-quality` with its bundled `references/omp-workflow-routing.md` and applicable domain guardrails. Establish release scope, base, HEAD, SPEC/REQUEST/plan and current environment. Surface incomplete tasks. Do not change source to obtain a passing verdict.

Dispatch lanes per the routing reference's "Lane dispatch" (static lanes get SHAs, scope, ACs and a `local://` patch only; execution lanes run isolated and count only if the main worktree stayed clean at an unchanged HEAD). Use exact evidence reuse per the routing reference. For production, require constructive review and an independent adversarial report at every risk tier. Run missing or mismatched lanes; report ran, reused, not applicable and not run with reasons. Do not infer acceptance from reviewer agreement or mapping syntax. Confirm all required ACs with relevant executed checks; run scoped CI, security, logging, docs, history, release rollout/rollback and applicable data/device/store checks from the launch skill. Run E2E only when opted in for the selected platform. Missing required evidence fails closed. Verify clean unchanged HEAD before a production GO.

Write `.teikk/SHIP-REPORT.md` using the ship template, with AC verdicts, blockers, lane provenance, and rollback plan. Demo GO must be explicit, with all required ACs proven, no safety blocker, and every missing production-only check listed. An unproven required AC or REFUTED never permits GO.
