#!/usr/bin/env bash
# Basis A: start the coding agent manually on one issue.
# Usage: scripts/start-agent.sh <issue-number>
# Requires: gh auth login, claude (Claude Code) on PATH. Run from the repo root.
set -euo pipefail
N="${1:?usage: start-agent.sh <issue-number>}"

git fetch origin
git checkout -B "issue-$N" "origin/main"

ISSUE="$(gh issue view "$N" --comments)"

claude "You are the coding agent in a software factory. Build the task below.
Work only inside the folder the spec names (default chess/). Do not touch .github/, n8n/, runner/.
Ask me if you need a decision. Do not push; I will review the diff.
When finished, summarise what you built and the test results.

$ISSUE"

echo "Review with: git diff main...issue-$N"
echo "Then: git push -u origin issue-$N && gh pr create --fill --body 'Closes #$N'"
