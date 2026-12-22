#!/usr/bin/env bash
# PreToolUse guard for Bash: lets routine work run without permission clicks
# and refuses pushes to dev/main, force pushes, merges and writes to repo
# settings. The decision logic lives in scripts/guard-command.mjs (tested).
# If node is missing or the guard script fails (crash, broken import), git
# pushes, GitHub API calls and pnpm installs fall back to asking; other
# commands get no decision.
set -uo pipefail

project="${CLAUDE_PROJECT_DIR:-$(pwd)}"
input=$(cat)

ask() {
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"guard-bash: %s"}}' "$1"
}

if command -v node >/dev/null 2>&1; then
  output=$(printf '%s' "$input" | node "$project/scripts/guard-command.mjs" 2>/dev/null)
  status=$?
  if [ "$status" -eq 0 ]; then
    printf '%s' "$output"
    exit 0
  fi
  reason="guard script failed (exit $status), cannot check this command."
else
  reason="node not found, cannot check this command."
fi

case "$input" in
  *push* | *"gh "* | *"pnpm "*install*) ask "$reason" ;;
esac
exit 0
