#!/usr/bin/env bash
# builds the site and uploads it to the vps. the web container serves files straight from disk,
# so no restart is needed. usage: scripts/deploy.sh [ssh-host]   (default: vps, from ~/.ssh/config)
set -euo pipefail

HOST="${1:-vps}"
DIR=/opt/chiragdev

cd "$(dirname "$0")/.."

# the build runs scripts/check-build.mjs: a page that breaks an seo, accessibility or csp rule never ships
npm run build
# loads the built pages in chromium under the exact csp from deploy/chiragdev.caddy: nothing may be blocked
npm run check:csp

# -rlt, not -a: don't copy owners or permissions; the vps folder's setgid group decides those.
# --omit-dir-times: only a folder's owner may set its time, and site/ belongs to root (made with sudo mkdir),
# so setting it fails the upload (rsync exit 23) for both chirag and deploy. file times are still kept.
# --delay-updates: new files go to temporary names and are renamed into place at the end,
# so a visitor never gets a half-uploaded site.
rsync -rlt --omit-dir-times --delete --delay-updates --human-readable --stats dist/ "$HOST:$DIR/site/" | tail -n 4

echo "deployed: https://chiragdev.com"
