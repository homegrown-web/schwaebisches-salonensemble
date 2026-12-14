#!/usr/bin/env bash
# PreToolUse guard for Bash: lets routine work run without permission clicks
# and refuses pushes to dev/main, force pushes, merges and writes to repo
# settings. The decision logic lives in scripts/guard-command.mjs (tested).
# If node is missing, git pushes and GitHub API calls fall back to asking.
set -uo pipefail

project="${CLAUDE_PROJECT_DIR:-$(pwd)}"
input=$(cat)

if command -v node >/dev/null 2>&1; then
  printf '%s' "$input" | node "$project/scripts/guard-command.mjs"
  exit 0
fi

case "$input" in
  *push* | *"gh "*)
    printf '%s' '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"guard-bash: node not found, cannot check this command."}}'
    ;;
esac
exit 0
