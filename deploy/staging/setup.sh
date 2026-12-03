#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 24.04 server for GolfCRM staging.
#
# Installs PostgreSQL (the app's database) and MongoDB (only used to load the
# old production backup, which is then copied into PostgreSQL).
#
# Run as root (or with sudo) on the new server:
#   API_DOMAIN=api-staging.golfclubpay.com \
#   ADMIN_DOMAIN=staging.golfclubpay.com \
#   LP_DOMAIN=www-staging.golfclubpay.com \
#   CERT_EMAIL=you@example.com \
#   REPO_URL=https://<token>@github.com/amplipay/golfclubpay.git \
#   BRANCH=main \
#   bash setup.sh
#
# REPO_URL needs read access to the private repo: use a fine-grained GitHub
# token with "Contents: read" on amplipay/golfclubpay only.
set -euo pipefail

: "${API_DOMAIN:?set API_DOMAIN}"
: "${ADMIN_DOMAIN:?set ADMIN_DOMAIN}"
: "${LP_DOMAIN:?set LP_DOMAIN}"
: "${CERT_EMAIL:?set CERT_EMAIL}"
: "${REPO_URL:?set REPO_URL}"
BRANCH="${BRANCH:-main}"
APP_USER=golfcrm
APP_DIR=/var/www/golfcrm
DB_NAME=golfcrm
PG_DB=golfcrm
PG_USER=golfcrm

if [ "$(id -u)" -ne 0 ]; then echo "Run as root (sudo)."; exit 1; fi
. /etc/os-release
if [ "$ID" != "ubuntu" ] || [ "${VERSION_ID%%.*}" -lt 22 ]; then
  echo "This script expects Ubuntu 22.04 or 24.04."; exit 1
fi

echo "==> System packages"
apt-get update -y
DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
DEBIAN_FRONTEND=noninteractive apt-get install -y curl git gnupg nginx certbot python3-certbot-nginx ufw openssl

echo "==> Node.js 22"
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1)" != "v22" ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
npm install -g pm2

echo "==> PostgreSQL"
DEBIAN_FRONTEND=noninteractive apt-get install -y postgresql
systemctl enable --now postgresql

echo "==> MongoDB 8.0 (for loading the old backup)"
if ! command -v mongod >/dev/null; then
  curl -fsSL https://www.mongodb.org/static/pgp/server-8.0.asc | gpg --dearmor -o /usr/share/keyrings/mongodb-server-8.0.gpg
  echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg ] https://repo.mongodb.org/apt/ubuntu ${VERSION_CODENAME}/mongodb-org/8.0 multiverse" \
    > /etc/apt/sources.list.d/mongodb-org-8.0.list
  apt-get update -y
  apt-get install -y mongodb-org
fi
systemctl enable --now mongod
for i in $(seq 1 30); do mongosh --quiet --eval 'db.runCommand({ping:1})' >/dev/null 2>&1 && break; sleep 1; done

echo "==> App user and code"
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --shell /bin/bash "$APP_USER"
mkdir -p "$APP_DIR"
if [ ! -d "$APP_DIR/.git" ]; then
  git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
  # Don't leave the token in the saved remote URL.
  git -C "$APP_DIR" remote set-url origin https://github.com/amplipay/golfclubpay.git
fi
mkdir -p "$APP_DIR/golfBE/uploads/images" "$APP_DIR/golfBE/uploads/private/gov-id"
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

echo "==> Database user and .env files"
SECRETS=/root/golfcrm-secrets.txt
if [ ! -f "$APP_DIR/golfBE/.env" ]; then
  DB_PASS=$(openssl rand -hex 24)
  PG_PASS=$(openssl rand -hex 24)
  JWT_SECRET=$(openssl rand -hex 48)
  ADMIN_PASS=$(openssl rand -base64 18 | tr -d '/+=')
  mongosh --quiet "$DB_NAME" --eval "
    if (!db.getUser('golfcrm')) {
      db.createUser({user:'golfcrm', pwd:'$DB_PASS', roles:[{role:'readWrite', db:'$DB_NAME'}]});
    }"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -q <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${PG_USER}') THEN
    CREATE ROLE ${PG_USER} LOGIN PASSWORD '${PG_PASS}';
  ELSE
    ALTER ROLE ${PG_USER} PASSWORD '${PG_PASS}';
  END IF;
END \$\$;
SQL
  sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${PG_DB}'" | grep -q 1 \
    || sudo -u postgres createdb -O "$PG_USER" "$PG_DB"
  cat > "$APP_DIR/golfBE/.env" <<ENV
DATABASE_URL=postgresql://${PG_USER}:${PG_PASS}@127.0.0.1:5432/${PG_DB}
# Only used by restore-backup.sh to copy the old MongoDB data into PostgreSQL
MONGO_URI=mongodb://golfcrm:${DB_PASS}@127.0.0.1:27017/${DB_NAME}?authSource=${DB_NAME}
PORT=4456
JWT_SECRET=${JWT_SECRET}
JWT_EXPIRE_IN=1d
DEFAULT_FIRSTNAME=Admin
DEFAULT_LASTNAME=User
DEFAULT_EMAIL=${CERT_EMAIL}
DEFAULT_PASSWORD=${ADMIN_PASS}
DEFAULT_PHONE=
DEFAULT_ADDRESS=
ENV
  umask 077
  printf 'PostgreSQL user golfcrm password: %s\nMongoDB user golfcrm password: %s\nStaging admin login: %s / %s\n' "$PG_PASS" "$DB_PASS" "$CERT_EMAIL" "$ADMIN_PASS" > "$SECRETS"
fi
# The sites allowed to call the API from a browser (added for installs made before this line existed too).
if ! grep -q '^CORS_ORIGINS=' "$APP_DIR/golfBE/.env"; then
  echo "CORS_ORIGINS=https://${ADMIN_DOMAIN},https://${LP_DOMAIN}" >> "$APP_DIR/golfBE/.env"
fi
cat > "$APP_DIR/golfFE/.env" <<ENV
NEXT_PUBLIC_API_BASE_URL=https://${API_DOMAIN}/api/
NEXT_PUBLIC_API_IMG_URL=https://${API_DOMAIN}
ENV
cat > "$APP_DIR/golfLP/.env" <<ENV
NEXT_PUBLIC_SITE_URL=https://${LP_DOMAIN}
ENV
chown "$APP_USER:$APP_USER" "$APP_DIR"/golf*/.env
chmod 600 "$APP_DIR"/golf*/.env

echo "==> Turn on MongoDB authentication (local connections only; PostgreSQL listens on localhost by default)"
if ! grep -q '^security:' /etc/mongod.conf; then
  printf '\nsecurity:\n  authorization: enabled\n' >> /etc/mongod.conf
  systemctl restart mongod
fi

echo "==> Install and build apps (takes several minutes)"
sudo -u "$APP_USER" -H bash "$APP_DIR/deploy/staging/deploy.sh" --no-pull

echo "==> PM2 on boot"
env PATH="$PATH" pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER" >/dev/null
sudo -u "$APP_USER" -H pm2 save

echo "==> Nginx"
sed -e "s/__API_DOMAIN__/${API_DOMAIN}/" -e "s/__ADMIN_DOMAIN__/${ADMIN_DOMAIN}/" -e "s/__LP_DOMAIN__/${LP_DOMAIN}/" \
  "$APP_DIR/deploy/nginx/golfcrm.conf.template" > /etc/nginx/sites-available/golfcrm.conf
ln -sf /etc/nginx/sites-available/golfcrm.conf /etc/nginx/sites-enabled/golfcrm.conf
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo "==> Firewall"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "==> HTTPS certificates"
certbot --nginx --non-interactive --agree-tos -m "$CERT_EMAIL" --redirect \
  -d "$API_DOMAIN" -d "$ADMIN_DOMAIN" -d "$LP_DOMAIN" \
  || echo "!! certbot failed. Check that all three domains point to this server's IP, then run the certbot line again."

echo
echo "Done. Admin:   https://${ADMIN_DOMAIN}"
echo "      API:     https://${API_DOMAIN}/api/"
echo "      Landing: https://${LP_DOMAIN}"
[ -f "$SECRETS" ] && echo "Generated passwords are in $SECRETS (root only)."
echo "Next: copy your backup files here and run deploy/staging/restore-backup.sh"
