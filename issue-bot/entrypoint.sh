#!/usr/bin/env bash
# Checks the container's settings, lets git push with GH_TOKEN, then starts the service.
# Arguments, if any, are run instead, e.g. `docker compose run --rm issue-bot ./issue-bot.sh --dry-run`.
set -euo pipefail

missing=()
for var in REPO ALLOWED_USERS GH_TOKEN GIT_USER_NAME GIT_USER_EMAIL; do
  [ -n "${!var:-}" ] || missing+=("$var")
done
if [ -z "${CLAUDE_CODE_OAUTH_TOKEN:-}" ] && [ -z "${ANTHROPIC_API_KEY:-}" ]; then
  missing+=("CLAUDE_CODE_OAUTH_TOKEN or ANTHROPIC_API_KEY")
fi
if [ ${#missing[@]} -gt 0 ]; then
  echo "set these in issue-bot/.env (see .env.example): ${missing[*]}" >&2
  exit 1
fi

gh auth setup-git
# A volume made by an older image may lack the shared group that lets Claude work in the clone.
chgrp bot /data && chmod 2775 /data

if [ $# -gt 0 ]; then exec "$@"; fi
exec node /app/issue-webhook.mjs
