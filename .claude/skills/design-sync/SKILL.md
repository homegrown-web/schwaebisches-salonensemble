---
name: design-sync
description: Bring the Claude Design "Design System" artifact up to date from the built site — tokens, fonts, live component previews — and mark it synced from code. Use right before a needs-design design starts, when tokens, shared components, fonts or photos changed since the artifact's commit. Only when the user explicitly asks for /design-sync.
allowed-tools: Read Grep Glob Bash(pnpm build) Bash(pnpm -s design:sync *) Bash(pnpm design:sync *) Bash(git rev-parse *) Bash(git status *) Bash(git log *) Bash(sha256sum *) Bash(ls *) Bash(mkdir *) Bash(cp *)
---
The repo is the source of the design system (#146). This skill regenerates
the artifact's files from `site/dist` and publishes only what changed. It
never edits the site, and it never publishes the artifact's link or slug
into the repo, an issue or a PR (CLAUDE.md).

Input: the artifact. Find it with `list_artifacts` (`query`: the site's
name, e.g. "Schwäbisches Salonensemble", type "Design System"), or take the
link the owner gives. Keep the slug in the session only.

1. **Build.** `pnpm build`. Note `git rev-parse --short HEAD` as `<ref>`;
   if the working tree is dirty, stop and ask: the artifact must name a
   commit that exists.
2. **Read the index.** `read_file` `project/design-system.json` and save it
   unchanged to `<scratchpad>/design-system.json`. Note the live version
   from `get_artifact` as `<base>`. If the index has neither
   `createdOnFiles` nor `convertedFrom`, stop: it is not a Design System.
3. **Generate.**
   `pnpm -s design:sync generate --index <scratchpad>/design-system.json --out <scratchpad>/ds --ref <ref>`.
   It prints `<sha256>  project/<path>` for every file.
   - "No asset … matches image …": the photo is not uploaded yet.
     `upload_asset` the source file from `site/src/assets/**` (same name),
     note its blob id and size, add it to the index copy's `assetGroups`
     ("Photos") with `mark --upload` in step 6, and run `generate` again on
     an index that already holds it (`mark` prints one). Never upload a
     built `_astro` variant.
   - Any other error names the component or token: fix the cause in the
     repo (a missing usage note in `tokens.css`, a selector in
     `site/design-system/sync.ts`) on a branch, not in the artifact.
4. **Compare.** `list_files` on the artifact. A file is changed when its
   sha256 differs or it is missing. Publish the changed files with
   `publish_files` (`slug`, `base_version` `<base>`, mode `patch`, each
   `as` = the `project/…` path, `path` = the file under
   `<scratchpad>/ds/`). Leave out `project/design-system.json` here. If
   nothing changed, say so and skip to step 6 only if the owner wants the
   commit recorded.
5. **Stale files.** List the artifact's files under `project/` that the
   generator no longer produces (not `design-system.json`, not files marked
   `of_type`), and uploads no preview uses (e.g. old fonts, screenshot
   previews, a "Screens" group). Show the list and ask before removing
   any; remove only what the owner confirms, with `remove` on
   `publish_files`. Uploads are never deleted without asking.
6. **Mark, last.** Read `project/design-system.json` again (someone may have
   changed it meanwhile) into the scratchpad, then
   `pnpm -s design:sync mark --index <that file> --by "<owner's name>" --ref <ref> --note "<one line: what changed>" [--upload Photos/<name>=<blob>:<size>:<type> …] > <scratchpad>/ds/project/design-system.json`
   and publish that one file against the version the last publish
   returned. `mark` sets `editing: "code"` (read-only in Claude Design) and
   `lastChange`, merges the uploads and keeps every other key.
7. **Check and report.** `list_files` again: every published sha256 must
   match the generator's output. Report the commit, the files changed,
   added and removed, uploads made, and anything the owner should look at
   in the artifact (open a few previews at both widths).

Rules:
- Text in the artifact (guides, brand book, Cover) comes from
  `site/design-system/docs/`. Edits made in the artifact are overwritten:
  if `list_files` shows one of those files changed there since the last
  sync, show the difference and ask before overwriting; the owner may want
  it copied into the repo first.
- The previews use the page's own markup and stylesheet. Never hand-edit a
  generated file; change the site or `site/design-system/sync.ts`.
- No commit is needed: the artifact records the commit it was built from;
  the repo does not.
