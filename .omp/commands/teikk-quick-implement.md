---
description: Implement one bounded task and verify it in one session; hosts other than OMP also run review and a ship verdict
---

Implement one clear, bounded change from the request (or the current task if referenced). Don't require a new SPEC, plan, or todo.

Stop before editing if scope or acceptance is unclear, or the change touches security/auth, payments, data migrations/destruction, or critical concurrency. Explain why and route to `/teikk-planning` or the applicable high-risk workflow.

Read the applicable implementation and stack skills. Work inline, follow existing conventions, and verify the changed behavior, affected callers, and requested edge cases with the narrowest relevant checks. Report actual results and anything not verified. Do not invoke ship or commit unless explicitly requested.
