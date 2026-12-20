---
name: handoff
description: Take a Claude Design handoff bundle for an issue, file it under design/, and link it from the issue. Use after /po for any issue labelled needs-design, before /architect. Only when the user explicitly asks for /handoff.
allowed-tools: Read Grep Glob Bash(gh api *) Bash(git add *) Bash(git commit *) Bash(unzip *) Bash(ls *) Bash(mkdir *) Bash(cp *)
---
Input: the issue number and one of: a handoff bundle (from Claude Design →
Export → "Hand off to Claude Code"), a downloaded ZIP path, or a link to
the design artifact in Claude Design.

1. Read the issue (`gh api repos/{owner}/{repo}/issues/<n>`). Determine the site
   (the folder under `design/`, here `salonensemble`) and a short slug.
2. Store the bundle unchanged in `design/<site>/<n>-<slug>/`. Never edit the
   designer's files. If a folder for this issue exists, add the new version
   as `v2/`, `v3/` … and keep the old ones. Leave out Claude Design's
   runtime (`support.js`, or any other file whose first line reads
   `// GENERATED from dc-runtime/…`): it is Anthropic's code, not the
   designer's, and is not published here (#150). Say in `HANDOFF.md` that
   it was left out.
   From an artifact link: `get_artifact` for its title and live version id,
   `list_files`, then `read_file` with `paths` (up to 32 per call) for
   every file (if `paths` is refused, one `path` per call), copied to the
   same relative paths in the folder. Leave out
   files marked `of_type` (the artifact type's own files) and the runtime
   as above. This snapshot is the design as of that version; a later edit
   in Claude Design needs a new handoff (`v2/`).
3. Write `design/<site>/<n>-<slug>/HANDOFF.md` (English):
   - Claude Design project name and export date (ask me if unknown), or
     for an artifact link its title, version id and the date of the
     snapshot; never its link or slug: the project is private (CLAUDE.md,
     no links to non-public content)
   - Screens and breakpoints the bundle covers
   - Every colour, font size and spacing value used that is NOT in the site's
     tokens (`docs/reference.md`) — list them; do not invent new tokens
   - Components it reuses vs. new components it implies
   - Visitor-facing German text, copied exactly
   - Anything the bundle leaves open (states, errors, empty lists, no-JS)
4. Comment on the issue with the folder path and the open points. Add
   acceptance criteria only with my confirmation, e.g. "AC-D1: at 390 px and
   1280 px the page matches design/<site>/<n>-<slug>/ in layout, hierarchy and
   tokens". Then replace the label `needs-design` with `ready-for-architect`:
   `gh api --method DELETE repos/{owner}/{repo}/issues/<n>/labels/needs-design` and
   `gh api --method POST repos/{owner}/{repo}/issues/<n>/labels -f 'labels[]=ready-for-architect'`.
   Comment with `gh api --method POST repos/{owner}/{repo}/issues/<n>/comments -F body=@/tmp/handoff-comment.md`.
5. Commit only the design folder: `design(<site>): handoff for #<n>`.

Rules:
- The design is input, not code. Its HTML/CSS is never copied into the site
  verbatim; the architect maps it to existing components and tokens.
- New tokens or design-system changes need my approval, then go into the
  site's token file in their own issue. The Design System artifact catches
  up before the next design starts (`docs/reference.md`, "Design workflow").
