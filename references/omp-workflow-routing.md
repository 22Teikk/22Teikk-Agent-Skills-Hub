# OMP review routing

Classify the selected diff and its callers. Unknown impact is HIGH; file and line counts do not lower risk.

| Risk | Scope | Build phase / review |
|---|---|---|
| LOW | No runtime or release behavior changes | Narrow verification and five-axis self-review |
| NORMAL | Behavior changes outside HIGH | OMP `reviewer` once per reviewed snapshot |
| HIGH | Auth, security permissions, payments, migrations, destructive persistence, critical concurrency/lifecycle, release or trust configuration, or unknown impact | Constructive review and independent `adversarial-reviewer` |

Apply the five-axis checklist and relevant domain guardrails to every lane. If the built-in `reviewer` is unavailable, use the portable `code-reviewer` checklist inline and report that mode. This is not independent review. If independent review is required but missing, report `UNPROVEN` and block the gate. A `REFUTED` verdict blocks regardless of other results. Require an attack log for `UNREFUTED`.

Select additional lanes by scope: built-in `security-reviewer` for auth/trust boundaries (static defensive review only), `test-engineer` for missing cross-layer evidence, `ui-ux-tester` for UI/device evidence, and the matching platform performance auditor for a measured performance AC. A specialist does not replace a required behavioral check. Run independent lanes in one batch when possible. Use only the operator's configured models and permissions.

Production ship requires constructive review and an independent adversarial pass for **every risk tier**, plus applicable specialist and release checks. Valid evidence may satisfy a lane without repeating it. Demo shipping follows the separate ship decision template.

## Lane dispatch

Static lanes (`code-reviewer`, `security-auditor`, `adversarial-reviewer`, `value-critic`) are installed read-only: no bash, no MCP, no memory. Write the reviewed patch to `local://review-<head>.patch` and pass only base and head SHAs, scope, ACs, the SPEC/REQUEST paths and that patch path. Do not pass constructive conclusions or the implementer's notes to the adversarial lane.

Execution lanes (`test-engineer`, `ui-ux-tester`, platform performance auditors) run with `task` `isolated: true` (or a temporary worktree at the reviewed HEAD) so they cannot change the checkout under review. Their evidence counts only when the main worktree was clean and HEAD unchanged before and after the lane. Record `Environment:` including shared build caches (for example `shared Gradle cache`).

## Exact-evidence reuse

Use the existing `.teikk/cache/ship-reports.md`, not a new ledger. Before recording or reusing evidence, require an empty `git status --porcelain=v1 --untracked-files=all`; the cache must be ignored, never tracked or exempted from this check. Skip caching if it would dirty the checkout. Explicitly resolve the reviewed base and full HEAD. Phase `startSha` describes scope only. Unknown or ambiguous scope cannot produce reusable evidence.

Each reviewed scope has a `## Review Evidence` section with these fields:

- `Base:` and `Head:`: full commit IDs; include the review scope (paths/task/ACs) separately.
- `Acceptance SHA-256:`: hash the UTF-8 manifest of three lines, in order SPEC, REQUEST, plan. Each line is `<repo-relative path>\t<lowercase SHA-256 of file bytes or MISSING>\n`. Use the actual selected paths and the documented legacy fallback. Do not hash paraphrases.
- `Environment:`: exact relevant runtime/toolchain versions, device/OS/build mode and target. Use `not applicable` where irrelevant and `unknown` when not established; unknown relevant values disqualify reuse.
- `Risk:`: tier from the table. Record each AC's ID and text, executed command, observed result, actor/lane, findings/verdict and timestamp. Record scope, independence and attack log for completed lanes. Give each result an observable trace or artifact.

Recompute the key at ship time. Reuse individual AC or lane evidence only for exact base, HEAD, acceptance digest, environment, risk and scope matches, and only if its provenance and recorded execution are readable and applicable. Do not reuse across SHAs or accept an old approval, prompt assertion, missing artifact, skipped check or inline self-review in place of a required independent lane. Run missing or mismatched checks afresh. Dirty work may be reviewed, but cannot reach production GO; recheck cleanliness and HEAD before deciding. A required AC without relevant executed evidence is `UNPROVEN`, even when all reviews agree.
