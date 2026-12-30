#!/usr/bin/env bash
# PostToolUse: format the edited file. Never blocks (PostToolUse cannot undo
# an edit anyway); formatting problems surface in `pnpm verify`.
set -uo pipefail

command -v jq >/dev/null 2>&1 || exit 0
file=$(jq -r '.tool_input.file_path // .tool_input.path // empty')
[ -n "$file" ] && [ -f "$file" ] || exit 0

case "$file" in
  *.ts|*.mts|*.js|*.mjs|*.astro|*.css|*.json|*.jsonc|*.md|*.yml|*.yaml)
    if [ -x "${CLAUDE_PROJECT_DIR:-.}/node_modules/.bin/prettier" ]; then
      "${CLAUDE_PROJECT_DIR:-.}/node_modules/.bin/prettier" --write --log-level warn "$file" >/dev/null 2>&1 || true
    fi
    ;;
esac
exit 0
