teikk-agents-skills loaded — workflow skills and personas across Define→Plan→Build→Verify→Review→Ship. The installed pack follows `platform` in `.teikk/spec/PROJECT.yaml` (`android`, `ios` or `flutter`); without it, core skills only.

## Skill Discovery

```
Task arrives
    │
    ├── Don't know what you want yet? ──────→ interview-me
    ├── Have a rough concept, need variants? → idea-refine
    ├── New project/feature/change? ──→ spec-driven-development
    ├── Have a spec, need tasks? ──────→ planning-and-task-breakdown
    ├── Implementing code? ────────────→ incremental-implementation
    │   ├── Android (Kotlin)? ─────────→ android-ui-kotlin, compose-animations when motion is in scope,
    │   │                                android-data-and-concurrency-kotlin, android-di-and-build, kotlin-specialist
    │   ├── Android (Java)? ───────────→ android-ui-java, android-data-and-concurrency-java, android-java-specialist
    │   ├── iOS? ──────────────────────→ agents/swift-expert (skill-stubs: ios-ui, ios-data, ios-di)
    │   ├── Flutter? ──────────────────→ flutter-ui, flutter-animations when motion is in scope, flutter-state-bloc
    │   │                                (or flutter-state-riverpod), flutter-data-and-concurrency, flutter-di-and-build, flutter-expert
    │   └── Cross-cutting? ────────────→ api-and-interface-design, context-engineering,
    │                                    source-driven-development, doubt-driven-development
    ├── Writing/running tests? ────────→ test-driven-development (+ android-testing-and-benchmark-*, android-e2e-maestro)
    ├── Something broke? ──────────────→ debugging-and-error-recovery
    ├── Reviewing code? ───────────────→ code-review-and-quality (+ code-simplification, security-and-hardening)
    ├── Committing/branching? ─────────→ git-workflow-and-versioning
    ├── CI/CD pipeline work? ──────────→ ci-cd-and-automation
    ├── Deprecating/migrating? ────────→ deprecation-and-migration
    ├── Writing docs/ADRs? ───────────→ documentation-and-adrs
    ├── Adding logs/metrics/alerts? ───→ observability-and-instrumentation
    ├── Session feels slow/expensive? ─→ machine-audit (standalone, user-initiated only)
    └── Deploying/launching? ─────────→ shipping-and-launch
```

Check for an applicable skill before starting non-trivial work; a small scoped edit does not need the full lifecycle. Full Core Operating Behaviors, Failure Modes, and the Quick Reference table live in the `using-agent-skills` skill — read it in full once you've identified which skill(s) apply, or at the start of a multi-skill task, not on every message. Heavy command prompts (`/teikk-spec`, `/teikk-build ultra`, `/teikk-ship`) use bundled skill references for sections only some invocations need — those files are read on-demand, not pre-loaded.
