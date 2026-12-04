#!/usr/bin/env bash
# Pull the latest code, install, migrate the database, build and restart all three apps.
# Run as the golfcrm user:  sudo -u golfcrm -H bash /var/www/golfcrm/deploy/staging/deploy.sh
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$APP_DIR"

if [ "${1:-}" != "--no-pull" ]; then
  git pull --ff-only
fi

# npm ci also builds the Prisma client (postinstall); then apply any new
# database migrations before the API restarts.
# The two scripts are safe to repeat: they only change passwords still in plain
# text and ID images still in the public folder.
(cd golfBE && npm ci --omit=dev && npm run db:migrate \
  && node scripts/hash-plaintext-passwords.js --apply \
  && node scripts/move-gov-id-images.js --apply)
(cd golfFE && npm ci --legacy-peer-deps && npm run build)
(cd golfLP && npm ci && npm run build)

if pm2 describe golfBE >/dev/null 2>&1; then
  pm2 reload ecosystem.config.cjs --update-env
else
  pm2 start ecosystem.config.cjs
fi
pm2 save
pm2 status
