#!/bin/zsh
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_DIR"

echo "=== [$(date '+%Y-%m-%d %H:%M:%S')] Starting daily WST snooker sync ==="

# Keep local branch aligned with origin/main without failing on generated cache
if [ -n "$(git status --porcelain scripts/__pycache__)" ]; then
  git checkout -- scripts/__pycache__
fi

git pull --rebase --autostash origin main

python3 scripts/refresh_live.py

if [ -n "$(git status --porcelain data-source public/data)" ]; then
  git add data-source public/data
  git commit -m "chore: daily 09:00 WST snooker data sync"
  git push origin main
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] Pushed updated WST data to origin/main."
else
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] No new WST data changes."
fi
