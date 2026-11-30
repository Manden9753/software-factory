#!/usr/bin/env bash
# Creates the factory state labels in the current repo. Requires: gh auth login
set -euo pipefail

mk() { gh label create "$1" --color "$2" --description "$3" --force; }

mk "Ideas"              "c5def5" "Rough task written by the human"
mk "Refining"           "bfd4f2" "AI step is rewriting the task"
mk "Ready for approval" "fbca04" "Human reads the AI spec. Comment = back to Refining"
mk "Approved"           "0e8a16" "Human-only. Waits for a free factory"
mk "Building"           "1d76db" "Coding agent works on branch issue-N"
mk "Waiting for you"    "d93f0b" "Agent has a question. Answer in a comment"
mk "Stuck"              "b60205" "Agent failed or ran over 30 minutes"
mk "Your QA"            "5319e7" "PR is ready for human review"
mk "Done"               "ededed" "PR merged or issue closed"
mk "Flagged"            "e99695" "Agent changed existing tests or .github/ (advanced)"
echo "Labels created."
