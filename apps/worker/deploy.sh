#!/usr/bin/env bash
# Puts one of the three on Cloudflare, with Goalwren's version as its note there. For GitHub only:
#   deploy.sh deploy | deploy:web | deploy:landing
set -euo pipefail
cd "$(dirname "$0")"

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] || [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  echo "::error::Nothing was put online. CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID is missing in GitHub's environment \"production\". See docs/setup/push.md, part 2, step 3."
  exit 1
fi
version="$(node -p "require('../app/package.json').version")"
WRANGLER_SEND_METRICS=false pnpm run "$1" --tag "$version" --message "Goalwren $version"
