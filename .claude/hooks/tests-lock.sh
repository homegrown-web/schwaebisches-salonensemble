#!/usr/bin/env bash
# PreToolUse guard for Edit/Write in the main session: once the tester has
# committed failing tests (.claude/state/tests-locked exists), test files are
# read-only until /ship removes the lock. Exit 2 blocks the tool call.
set -uo pipefail

project="${CLAUDE_PROJECT_DIR:-$(pwd)}"
[ -f "$project/.claude/state/tests-locked" ] || exit 0

if ! command -v jq >/dev/null 2>&1; then
  echo "tests-lock: jq is required" >&2
  exit 2
fi

file=$(jq -r '.tool_input.file_path // .tool_input.path // empty')
rel="${file#"$project"/}"

if [[ "$rel" =~ \.(test|spec)\.ts$ || "$rel" =~ (^|/)e2e/ || "$rel" =~ (^|/)fixtures/ ]]; then
  echo "Test files are locked after the red phase. If a test looks wrong, use /flag-test and stop instead of editing it." >&2
  exit 2
fi
exit 0
