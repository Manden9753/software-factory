#!/usr/bin/env bash
# Creates the 11 chess tasks as issues with label "Ideas".
# Each "## N." section in tasks/chess-issues.md becomes one issue.
# Requires: gh auth login, labels created (scripts/setup-labels.sh)
set -euo pipefail
cd "$(dirname "$0")/.."

python3 - <<'PY'
import re, subprocess, pathlib
text = pathlib.Path("tasks/chess-issues.md").read_text()
parts = re.split(r"^## \d+\.\s*", text, flags=re.M)[1:]
for p in parts:
    title, _, body = p.partition("\n")
    subprocess.run(["gh", "issue", "create", "--title", title.strip(),
                    "--body", body.strip(), "--label", "Ideas"], check=True)
    print("created:", title.strip())
PY
