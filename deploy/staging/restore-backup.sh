#!/usr/bin/env bash
# Restore the production MongoDB backup onto staging and copy it into PostgreSQL.
# Run as root after setup.sh:
#   bash restore-backup.sh /root/golfcrm-backup.archive.gz /root/golfcrm-uploads.tar.gz
#
# The production database is called golfclub_golfcrm. On staging it is golfcrm,
# so the restore renames it. Existing staging data (in both MongoDB and
# PostgreSQL) is replaced.
set -euo pipefail
DUMP="${1:?path to golfcrm-backup.archive.gz}"
UPLOADS="${2:-}"
APP_DIR=/var/www/golfcrm
SRC_DB=golfclub_golfcrm
DST_DB=golfcrm

URI=$(grep '^MONGO_URI=' "$APP_DIR/golfBE/.env" | cut -d= -f2- | tr -d '\r"')

echo "==> Restoring database ${SRC_DB} -> ${DST_DB}"
mongorestore --uri="$URI" --gzip --archive="$DUMP" \
  --nsInclude="${SRC_DB}.*" --nsFrom="${SRC_DB}.*" --nsTo="${DST_DB}.*" --drop

if [ -n "$UPLOADS" ]; then
  echo "==> Restoring uploaded images"
  tar xzf "$UPLOADS" -C "$APP_DIR/golfBE"
  chown -R golfcrm:golfcrm "$APP_DIR/golfBE/uploads"
fi

echo "==> Copying MongoDB data into PostgreSQL"
set +e
sudo -u golfcrm -H bash -c "cd $APP_DIR/golfBE && npm run --silent db:copy-from-mongo -- --replace"
COPY_STATUS=$?
set -e

sudo -u golfcrm -H pm2 restart golfBE
if [ "$COPY_STATUS" -eq 2 ]; then
  echo "Done, but some documents were skipped (see the copy report above)."
elif [ "$COPY_STATUS" -ne 0 ]; then
  echo "The copy into PostgreSQL failed (see above)."; exit 1
else
  echo "Done. Log in with your normal production accounts."
fi
