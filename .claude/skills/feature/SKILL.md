---
name: feature
description: Run the whole workflow for one change in this session — issue, optional design handoff, plan, tests, implementation, review, pull request into dev — and stop only where I have to decide. Only when the user explicitly asks for /feature.
allowed-tools: Read Grep Glob Edit Write Agent Task Bash(pnpm *) Bash(git *) Bash(gh api *)
---
Run the steps of the workflow in CLAUDE.md one after another, in this
session, without asking me to start the next one. Each step follows its own
skill file; read it when you reach the step. Stop only at the gates below.

1. **Issue** — follow `.claude/skills/po/SKILL.md`.
   GATE 1: show me the issue draft. Create it only after I approve.
2. **Design** — only if the issue is labelled `needs-design`. If the change
   fits `.claude/skills/design-build/SKILL.md`, propose that path; if I
   agree, stop here: I design first, then start `/design-build <issue>`.
   Otherwise:
   GATE 2: tell me to design in Claude Design and hand off. Wait for the
   bundle, then follow `.claude/skills/handoff/SKILL.md`.
3. **Plan** — follow `.claude/skills/architect/SKILL.md`, in plan mode.
   GATE 3: I approve the plan (exit plan mode only with my approval).
4. **Tests** — start the `tester` agent with the issue number and the plan's
   "Seams for the tester" list, nothing else. Wait for it.
5. **Implementation** — on the work branch (CLAUDE.md, Tools;
   `feat/<issue>-<slug>` or `fix/…` outside cloud sessions), in
   small commits, until `pnpm verify` is green. If a locked test looks
   wrong, follow `.claude/skills/flag-test/SKILL.md` and stop.
6. **Review** — start the `reviewer` agent with the issue number and the
   branch name only. Fix every BLOCKING finding, then run the reviewer
   again with the same two inputs. Repeat until it reports `BLOCKING: 0`.
   Stop and ask me after three rounds.
   NIT findings alone never start another round: fix the ones you agree with
   before shipping, without a new review, and list the rest in the PR under
   "Open NITs".
7. **Pull request** — follow `.claude/skills/ship/SKILL.md`. GATE 4: ask me
   before pushing and creating the PR (the permissions no longer ask).

## Autopilot: `/feature auto <idea>`

Same steps, but GATE 1, GATE 3 and GATE 4 do not wait for me. The pull
request is the gate: I review it (with the CI screenshots) and merge it, or
reject it.

- **Issue:** write it yourself following the po skill, without the
  interview. Put your assumptions in a section "Assumptions" so I can see
  them. Create it right away and label it `autopilot`.
- **Plan:** follow the architect skill, but not in plan mode. Post the plan
  as a comment on the issue, then go on.
- **Push and PR:** push the work branch and open the PR (the guard hook
  allows this for work branches only). Mention in the PR body that it was
  made on autopilot.

Autopilot still stops and asks me, and does nothing in the meantime, when:
- the honest "Why now" is "little", or the issue needs a decision (ADR) or
  should be split before anything can be built (po skill, Size);
- the issue would need `needs-design` (new page, section, component,
  layout, or a new or changed design token);
- a new dependency or a licence outside the allowlist is needed;
- visitor-facing text is missing or unclear (content belongs to the
  authors, ADR 0006): use a `[PLACEHOLDER]` only where CLAUDE.md allows
  it, otherwise ask;
- a locked test looks wrong (`/flag-test`);
- the change grows beyond the issue, touches the core's public API, or a
  hard rule in CLAUDE.md;
- the reviewer still reports BLOCKING findings after three rounds.

When you stop, post the open question as a comment on the issue too, so I
see it on my phone.

## Finish

Finish with one short report: issue URL, PR URL, what the tests cover,
reviewer result, and anything I still have to do (merge, accept on the dev
site).

Rules:
- Between gates, do not ask "shall I continue?". Do ask when something is
  unclear, a decision is mine (new dependency, new token, scope change), or
  a hard rule in CLAUDE.md would be touched.
- If the change turns out bigger than the issue says, stop and tell me.
- Never merge, never push to `dev` or `main`, never deploy.
