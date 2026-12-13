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
2. **Design** — only if the issue is labelled `needs-design`:
   GATE 2: tell me to design in Claude Design and hand off. Wait for the
   bundle, then follow `.claude/skills/handoff/SKILL.md`.
3. **Plan** — follow `.claude/skills/architect/SKILL.md`, in plan mode.
   GATE 3: I approve the plan (exit plan mode only with my approval).
4. **Tests** — start the `tester` agent with the issue number and the plan's
   "Seams for the tester" list, nothing else. Wait for it.
5. **Implementation** — on a branch `feat/<issue>-<slug>` (or `fix/…`), in
   small commits, until `pnpm verify` is green. If a locked test looks
   wrong, follow `.claude/skills/flag-test/SKILL.md` and stop.
6. **Review** — start the `reviewer` agent with the issue number and the
   branch name only. Fix every BLOCKING finding, then run the reviewer
   again with the same two inputs. Repeat until it reports `BLOCKING: 0`.
   Stop and ask me after three rounds.
7. **Pull request** — follow `.claude/skills/ship/SKILL.md`. Pushing and
   creating the PR ask for permission; that is GATE 4.

Finish with one short report: issue URL, PR URL, what the tests cover,
reviewer result, and anything I still have to do (merge, accept on the dev
site, `/design-sync`).

Rules:
- Between gates, do not ask "shall I continue?". Do ask when something is
  unclear, a decision is mine (new dependency, new token, scope change), or
  a hard rule in CLAUDE.md would be touched.
- If the change turns out bigger than the issue says, stop and tell me.
- Never merge, never push to `dev` or `main`, never deploy.
