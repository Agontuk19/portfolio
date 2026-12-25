#!/usr/bin/env bash
# Moves a release branch, then waits until Vercel reports the result of the deployment.
# Usage: deploy.sh <api|web> <commit>
set -euo pipefail

app=$1
sha=$2
branch="release/$app"
project="portfolio-$app"

if [[ $(git ls-remote origin "refs/heads/$branch" | cut -f1) == "$sha" ]]; then
  # A repeated run: the deployment may already have finished.
  since="1970-01-01T00:00:00Z"
else
  # Ignores what Vercel said about this commit before the branch moved.
  since=$(jq -nr 'now - 30 | todate')
  # Without force, so a release can only move forward.
  git push --quiet origin "$sha:refs/heads/$branch"
fi

for ((i = 0; i < ${ATTEMPTS:-120}; i++)); do
  state=$(gh api "repos/$GITHUB_REPOSITORY/commits/$sha/statuses?per_page=100" | jq -r \
    --arg project "$project" --arg since "$since" \
    '[.[] | select((.context | endswith($project)) and .updated_at >= $since)][0].state // "pending"')
  case $state in
    success) echo "$project is deployed." && exit 0 ;;
    failure | error) echo "$project failed to deploy. See the Vercel dashboard." && exit 1 ;;
  esac
  sleep "${INTERVAL:-5}"
done
echo "Vercel did not report a result for $project in time."
exit 1
