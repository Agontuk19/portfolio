#!/usr/bin/env bash
# Prints which applications differ from what their release branch last deployed.
# Usage: plan-release.sh <commit>
set -euo pipefail

sha=$1

needs_release() {
  local released="refs/remotes/origin/release/$1"
  shift
  git rev-parse --verify --quiet "$released" >/dev/null || return 0
  # An older commit than the released one is never deployed.
  if git merge-base --is-ancestor "$sha" "$released"; then return 1; fi
  ! git diff --quiet "$released" "$sha" -- "$@"
}

report() {
  if needs_release "$@"; then echo "$1=true"; else echo "$1=false"; fi
}

report api apps/api ':!apps/api/tests'
report web apps/web package.json pnpm-lock.yaml pnpm-workspace.yaml ':!apps/web/tests'
