#!/usr/bin/env bash
# Runs a command with a Node >= 24 runtime on PATH.
# Needed because MCP servers (and Turbopack helpers) inherit whatever `node`
# the parent process had, which on this machine defaults to an old v14.
set -euo pipefail

REQUIRED_MAJOR=24

node_too_old() {
  command -v node >/dev/null 2>&1 || return 0
  [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -lt "$REQUIRED_MAJOR" ]
}

if node_too_old && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  # shellcheck disable=SC1090
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  nvm use --silent >/dev/null 2>&1 || nvm use --silent 24 >/dev/null 2>&1 || true
fi

if node_too_old; then
  echo "Node >= ${REQUIRED_MAJOR} is required (found $(node -v 2>/dev/null || echo none))." >&2
  exit 1
fi

exec "$@"
