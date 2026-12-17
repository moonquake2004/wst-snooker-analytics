#!/bin/zsh
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_DIR"

echo "=== [$(date '+%Y-%m-%d %H:%M:%S')] Starting daily WST snooker sync ==="

# Recover cleanly if a previous run left an unfinished rebase/merge
if [ -d .git/rebase-merge ] || [ -d .git/rebase-apply ]; then
  git rebase --abort || true
fi
if [ -f .git/MERGE_HEAD ]; then
  git merge --abort || true
fi

# Discard stale generated data changes so fast-forward pull never conflicts
if [ -n "$(git status --porcelain scripts/__pycache__)" ]; then
  git checkout -- scripts/__pycache__ || true
fi
if [ -n "$(git status --porcelain data-source public/data)" ]; then
  git checkout -- data-source public/data || true
fi

git pull --ff-only origin main

python3 scripts/refresh_live.py

if [ -n "$(git status --porcelain data-source public/data)" ]; then
  git add data-source public/data
  git commit -m "chore: daily 09:00 WST snooker data sync"
  git push origin main
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] Pushed updated WST data to origin/main."
else
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] No new WST data changes."
fi
