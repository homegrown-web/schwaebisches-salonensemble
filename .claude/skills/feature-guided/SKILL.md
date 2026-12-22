---
name: feature-guided
description: Like /feature, but I approve the issue and the plan first; for complex features where a wrong plan would be costly (several pages or components, core or content schema, an architecture decision, unclear requirements). Only when the user explicitly asks for /feature-guided.
allowed-tools: Read Grep Glob Edit Write Agent Task Bash(pnpm *) Bash(git *) Bash(gh api *)
---
Follow `.claude/skills/feature/SKILL.md`, including its stop conditions,
finish and rules. Only steps 1 and 2 differ: they wait for me.

1. **Issue** — follow `.claude/skills/po/SKILL.md` with the interview.
   Given an issue number, ask only about what that issue leaves open.
   GATE: show me the draft; create or update the issue only after I approve.
   If it needs a design, stop for it now, as in `/feature`, before planning.
2. **Plan** — follow `.claude/skills/architect/SKILL.md`, in plan mode.
   GATE: I approve the plan. Then write the ADR, if the plan has one, post
   the plan as a comment on the issue and go on with step 3 of `/feature`.

The stop conditions that propose this path do not apply here, and a needed
ADR is decided in the plan; it does not stop step 1. What I approved in the issue or the plan (an ADR, a change to the core's
public API, a new dependency) needs no second stop. There is no gate before
the push: the pull request is the gate.
