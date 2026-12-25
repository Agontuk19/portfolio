#!/usr/bin/env bash
# Checks that the website works end to end and that the API refuses anonymous requests. Read-only.
set -euo pipefail

: "${WEB_URL:?}" "${API_URL:?}"
failed=0

for path in / /health/live /health/ready /openapi.json; do
  IFS='|' read -r code type location < <(curl --silent --max-time 20 --output /dev/null \
    --write-out '%{http_code}|%{content_type}|%{redirect_url}\n' "${API_URL%/}$path")
  # A problem response comes from the API itself, so the request was not stopped before it.
  if [[ $type != application/problem+json* &&
    ($code == 401 || $code == 403 || ($code == 30? && $location == https://vercel.com/*)) ]]; then
    echo "API $path is refused ($code)."
  else
    echo "API $path is NOT protected ($code)."
    failed=1
  fi
done

working=0
for ((i = 0; i < ${ATTEMPTS:-6}; i++)); do
  page=$(curl --silent --fail --max-time 30 "$WEB_URL") || page=""
  if [[ $page == *"All systems are available."* ]]; then
    working=1
    break
  fi
  sleep "${INTERVAL:-5}"
done
if ((working)); then echo "The website reads from the database."; else
  echo "The website is not working."
  failed=1
fi
exit "$failed"
