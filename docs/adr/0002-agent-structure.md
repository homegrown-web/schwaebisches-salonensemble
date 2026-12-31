# 0002 — Agent structure: one main session, two isolated checkers

- Status: accepted (paths and test rule refined by 0010; mutation tests
  removed: 0012)
- Date: 2026-12-11

## Context

We want PO, architect, tester and reviewer roles. Research on LLM
multi-agent systems shows that role-based agent teams rarely beat a single
agent on coding tasks and fail at hand-offs, while two kinds of separation do
help: independent test design and review in a fresh context.

Evidence (see `docs/plan.md`, section "Belege zur Agentenstruktur"):
- MAST (Cemri et al., NeurIPS 2025): gains of multi-agent systems over single
  agents are often minimal; failures cluster in specification, inter-agent
  misalignment and verification.
- Controlled experiment on 133 LeetCode problems (Yu et al., 2025, submitted to TOSEM):
  single agent 98.50 % vs four-role multi-agent 97.74 % acceptance.
- Automated code review (Li, Dam, Ahmed, 2026): single agents comparable or
  better than multi-agent reviewers at a fraction of the tokens.
- Cross-Context Review (Song, 2026): review in a fresh session found more
  errors than same-session review; a context-aware subagent did worse than a
  fresh one.
- ImpossibleBench (Zhong, Raghunathan, Carlini, ICLR 2026): agents exploit
  tests; read-only tests block test edits; an explicit "flag for a human"
  option cut cheating sharply for some models.
- AgentCoder (Huang et al., 2024): a test designer working independently of
  the programmer improved pass@1.
- Evaluating AGENTS.md (Gloaguen et al., 2026): context files with
  unnecessary requirements lowered success and raised cost by over 20 %;
  human-written files should hold minimal requirements.

## Decision

- PO and architect are skills in the main session (no hand-off loss; the
  plan's reasoning stays available for implementation).
- Tester is a subagent that sees only the issue and the list of seams, may
  write only test files, and its tests are locked afterwards.
  Refactoring locked e2e specs (moving tests between levels and viewport
  presets, assertions verbatim): ADR 0009.
- Reviewer is a read-only subagent briefed with issue number and branch only,
  never with the implementer's summary.
- `/flag-test` gives the implementer an explicit way to dispute a test.
- CLAUDE.md holds only rules; facts live in `docs/reference.md`.
- Determinism (hooks, CI gates, mutation tests) carries the enforcement, not
  prompts.

## Consequences

Fewer hand-offs and tokens; independence only where it is measurably useful.
The architect step depends on me switching to the strongest model.

## Alternatives considered

- Architect as a subagent (first draft): its exploration stays in a context
  the implementer never sees; MAST lists such misalignment as a main failure
  cause.
- Full role team (BMAD-style): no measured benefit at this size, more cost.
- Cross-vendor review model: helped on documents more than on code in the
  only study found; not worth a second vendor here.
