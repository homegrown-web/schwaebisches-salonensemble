#!/usr/bin/env bash
# PreToolUse guard for Edit/Write: allow only paths (relative to the project)
# that match the extended regex given as $1. Exit 2 blocks the tool call;
# exit 1 would NOT block, so every failure path below uses exit 2.
set -uo pipefail

allowed_regex="${1:-}"
if [ -z "$allowed_regex" ]; then
  echo "guard-paths: no allowed-path regex configured" >&2
  exit 2
fi
if ! command -v jq >/dev/null 2>&1; then
  echo "guard-paths: jq is required (brew install jq / apt install jq)" >&2
  exit 2
fi

file=$(jq -r '.tool_input.file_path // .tool_input.path // empty')
if [ -z "$file" ]; then
  exit 0
fi

project="${CLAUDE_PROJECT_DIR:-$(pwd)}"
rel="${file#"$project"/}"

if [[ "$rel" =~ $allowed_regex ]]; then
  exit 0
fi

echo "This agent may only write paths matching /$allowed_regex/. Refused: $rel" >&2
exit 2
