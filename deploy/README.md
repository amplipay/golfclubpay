# Deploying GolfCRM to staging

Target: a fresh **Ubuntu 24.04** server (4 vCPU, 8 GB RAM, 80 GB SSD) with root access,
and three DNS records pointing at its IP (for example `staging.golfclubpay.com`,
`api-staging.golfclubpay.com`, `www-staging.golfclubpay.com`).

## 1. First-time setup (as root on the new server)

```bash
curl -fsSL -H "Authorization: Bearer <TOKEN>" \
  https://raw.githubusercontent.com/amplipay/golfclubpay/main/deploy/staging/setup.sh -o setup.sh

API_DOMAIN=api-staging.golfclubpay.com \
ADMIN_DOMAIN=staging.golfclubpay.com \
LP_DOMAIN=www-staging.golfclubpay.com \
CERT_EMAIL=you@example.com \
REPO_URL=https://<TOKEN>@github.com/amplipay/golfclubpay.git \
bash setup.sh
```

`<TOKEN>` is a GitHub fine-grained personal access token with **Contents: read** on
`amplipay/golfclubpay` only. The script removes it from the saved git remote.

The script installs Node 22, PM2, PostgreSQL (the app's database), MongoDB 8 (only for
loading the old backup; auth on, local only), Nginx, a firewall and
Let's Encrypt certificates, generates every `.env` with random secrets, builds all three
apps and starts them under PM2 as the `golfcrm` user. Generated passwords are written to
`/root/golfcrm-secrets.txt`.

## 2. Load the production backup

This restores the MongoDB backup and then copies everything into PostgreSQL with
`golfBE/scripts/copy-mongo-to-postgres.js`, printing a report of anything it skipped.

Copy `golfcrm-backup.archive.gz` and `golfcrm-uploads.tar.gz` to `/root/` on the server
(for example with `scp`), then:

```bash
bash /var/www/golfcrm/deploy/staging/restore-backup.sh \
  /root/golfcrm-backup.archive.gz /root/golfcrm-uploads.tar.gz
```

## 3. Later deploys

Deploys run `npm run db:migrate` in `golfBE`, so new database migrations are applied
automatically.

```bash
sudo -u golfcrm -H bash /var/www/golfcrm/deploy/staging/deploy.sh
```

## Ports (internal only, behind Nginx)

| App | Port |
|---|---|
| golfBE (API) | 4456 |
| golfFE (admin) | 3019 |
| golfLP (landing) | 3000 |
