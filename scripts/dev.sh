#!/usr/bin/env bash
# Starts the Next.js dev server with a Node version this project supports.
# Turbopack spawns helper `node` processes from PATH, so PATH must point at the
# right runtime -- not just the shell we were launched from.
set -euo pipefail

cd "$(dirname "$0")/.."

REQUIRED_MAJOR=24

need_nvm() {
  command -v node >/dev/null 2>&1 || return 0
  [ "$(node -p 'process.versions.node.split(".")[0]')" -lt "$REQUIRED_MAJOR" ]
}

if need_nvm && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  # shellcheck disable=SC1090
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  nvm use >/dev/null 2>&1 || nvm use 24 >/dev/null 2>&1 || true
fi

if need_nvm; then
  echo "Node >= ${REQUIRED_MAJOR} is required (found $(node -v 2>/dev/null || echo none))." >&2
  exit 1
fi

echo "Using $(node -v) from $(command -v node)"
exec node node_modules/next/dist/bin/next dev -p "${PORT:-4210}"
