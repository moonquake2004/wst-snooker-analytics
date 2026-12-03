#!/bin/zsh
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_DIR"

# Discard stale generated data changes if any so fast-forward pull never conflicts
if [ -n "$(git status --porcelain data-source public/data)" ]; then
  git checkout -- data-source public/data
fi

git pull --ff-only origin main
