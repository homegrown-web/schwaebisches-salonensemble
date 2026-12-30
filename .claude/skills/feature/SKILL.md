---
name: feature
description: Run the whole workflow for one change in this session — issue, plan, tests, implementation, review, pull request into dev — without waiting for approvals; stop only where I have to decide. Only when the user explicitly asks for /feature.
allowed-tools: Read Grep Glob Edit Write Agent Task Bash(pnpm *) Bash(git *) Bash(gh api *)
---
Run the steps of the workflow in CLAUDE.md one after another, in this
session, without asking me to start the next one. Each step follows its own
skill file; read it when you reach the step. Where a skill file waits for my
approval, the text here wins. The pull request is the gate: I review it
(with the CI screenshots) and merge it, or reject it.

1. **Issue** — given an issue number, use that issue. Otherwise write it
   yourself following `.claude/skills/po/SKILL.md`, without the interview.
   Put your assumptions in a section "Assumptions" so I can see them.
   Create it right away.
2. **Plan** — follow `.claude/skills/architect/SKILL.md`, but not in plan
   mode. Post the plan as a comment on the issue, then go on.
3. **Tests** — start the `tester` agent with the issue number and the plan's
   "Seams for the tester" list, nothing else. Wait for it.
4. **Implementation** — on the work branch (CLAUDE.md, Tools;
   `feat/<issue>-<slug>` or `fix/…` outside cloud sessions), in
   small commits, until `pnpm verify` is green. If a locked test looks
   wrong, follow `.claude/skills/flag-test/SKILL.md` and stop.
5. **Review** — start the `reviewer` agent with the issue number and the
   branch name only. Fix every BLOCKING finding, then run the reviewer
   again with the same two inputs. Repeat until it reports `BLOCKING: 0`.
   NIT findings alone never start another round: fix the ones you agree with
   before shipping, without a new review, and list the rest in the PR under
   "Open NITs".
6. **Pull request** — follow `.claude/skills/ship/SKILL.md`: push the work
   branch and open the PR without asking.

## When to stop and ask

Stop, and do nothing in the meantime, when:
- the honest "Why now" is "little", or the issue needs a decision (ADR) or
  should be split before anything can be built (po skill, Size);
- I should see the plan before you build, because a wrong one would be costly
  (several pages or components, unclear requirements): propose
  `/feature-guided <issue>`;
- the issue needs `needs-design` (new page, section, component, layout, or
  a new or changed design token) and has no handoff yet. If the change fits
  `.claude/skills/design-build/SKILL.md`, propose that path: I design first,
  then start `/design-build <issue>`. Otherwise tell me to design in Claude
  Design; once I hand off, follow `.claude/skills/handoff/SKILL.md` and go
  on with the plan;
- a new dependency or a licence outside the allowlist is needed;
- visitor-facing text is missing or unclear (content belongs to the
  authors, ADR 0006): use a `[PLACEHOLDER]` only where CLAUDE.md allows
  it, otherwise ask;
- a locked test looks wrong (`/flag-test`);
- the change grows beyond the issue, touches `packages/core` (ADR 0012), or a
  hard rule in CLAUDE.md;
- the reviewer still reports BLOCKING findings after three rounds.

When you stop, post the open question as a comment on the issue too, if
there is one, so I see it on my phone.

## Finish

Finish with one short report: issue URL, PR URL, what the tests cover,
reviewer result, and anything I still have to do (merge, accept on the dev
site).

Rules:
- Do not ask "shall I continue?"; ask only in the cases above.
- Never merge, never push to `dev` or `main`, never deploy.
