#!/bin/bash
# Kör Codex på en uppgiftsfil. Används av Muse (projektledaren).
# Användning: ./scripts/run-codex.sh tasks/001-match3-karna.md
# Kräver: Codex inloggad (`codex login`). Codex får bara skriva i detta repo.
set -euo pipefail
TASK="${1:?Ange uppgiftsfil, t.ex. tasks/001-match3-karna.md}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO"
echo "Uppgift: $TASK"
echo "Repo: $REPO"
codex exec --approve-for-me --skip-git-repo-check -C "$REPO" "$(cat "$TASK")" < /dev/null
