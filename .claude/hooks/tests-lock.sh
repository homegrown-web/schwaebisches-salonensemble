#!/usr/bin/env bash
# PreToolUse guard for Edit/Write in the main session: once the tester has
# committed failing tests (.claude/state/tests-locked exists), test files are
# read-only until /ship removes the lock. Exit 2 blocks the tool call.
# One owner-approved change (/flag-test step 5): while
# .claude/state/test-change-approved holds the dispute link on its first
# line (scripts/test-change-approval.mjs), test edits pass. An issue link
# followed by file lines (ADR 0010, rule 3; #125) lets only those files pass.
# A token without file lines passes everything, as before #125; approve()
# never writes one for an issue link, and CI still guards the tester's tests.
set -uo pipefail

project="${CLAUDE_PROJECT_DIR:-$(pwd)}"
[ -f "$project/.claude/state/tests-locked" ] || exit 0

if ! command -v jq >/dev/null 2>&1; then
  echo "tests-lock: jq is required" >&2
  exit 2
fi

file=$(jq -r '.tool_input.file_path // .tool_input.path // empty')
rel="${file#"$project"/}"

approved="$project/.claude/state/test-change-approved"
dispute='^https://github\.com/homegrown-web/schwaebisches-salonensemble/issues/[0-9]+(#issuecomment-[0-9]+)?$'
if [ -f "$approved" ] && [[ "$(head -n 1 "$approved")" =~ $dispute ]]; then
  named=$(tail -n +2 "$approved" | grep -v '^[[:space:]]*$')
  if [[ "$(head -n 1 "$approved")" == *"#issuecomment-"* || -z "$named" ]]; then
    exit 0
  fi
  if grep -qxF -- "$rel" <<<"$named"; then
    exit 0
  fi
fi

if [[ "$rel" =~ \.(test|spec)\.ts$ || "$rel" =~ (^|/)e2e/ || "$rel" =~ (^|/)fixtures/ ]]; then
  echo "Test files are locked after the red phase. If a test looks wrong, use /flag-test and stop instead of editing it." >&2
  exit 2
fi
exit 0
