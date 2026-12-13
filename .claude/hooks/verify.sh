#!/usr/bin/env bash
# Stop hook: before Claude reports "done", run the fast checks. On failure,
# exit 2 so the errors go back to Claude and it keeps working.
set -uo pipefail

project="${CLAUDE_PROJECT_DIR:-$(pwd)}"
cd "$project" || exit 0

input=$(cat)
# Avoid endless loops: if this stop was already triggered by this hook once,
# let it end and leave the failure visible to the human.
if command -v jq >/dev/null 2>&1 && [ "$(printf '%s' "$input" | jq -r '.stop_hook_active // false')" = "true" ]; then
  exit 0
fi

# Nothing changed on this branch (committed or not) → nothing to verify.
base=$(git merge-base HEAD origin/dev 2>/dev/null || git rev-parse HEAD 2>/dev/null)
if [ -z "$(git diff --name-only "$base" 2>/dev/null)" ] && [ -z "$(git status --porcelain 2>/dev/null)" ]; then
  exit 0
fi

# Before the project is scaffolded there is no verify script yet.
if [ ! -f package.json ] || ! grep -q '"verify"' package.json; then
  exit 0
fi

if ! output=$(pnpm -s verify 2>&1); then
  printf 'pnpm verify failed. Fix the cause (do not weaken tests):\n%s\n' "$(printf '%s' "$output" | tail -n 60)" >&2
  exit 2
fi
exit 0
