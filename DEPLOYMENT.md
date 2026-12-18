# Production deployment preparation

This repository contains deployment templates only. They do not connect to the VPS, change DNS, run migrations, or restart services.

## Backend environment

Create `backend/.env` outside Git from `backend/.env.example` and set a least-privileged PostgreSQL role. Keep the file readable only by the deployment user. `DATABASE_URL`, `NODE_ENV=production`, `PORT=3001`, and `CORS_ORIGIN=https://arvicoapps.site` are required.

## Database migrations and owner bootstrap

Review migrations `010_owner_auth_sessions.sql` and `011_product_attributes.sql` with the owner before applying them. They are additive, but must be applied to a backup/test database first. Never run them against production without explicit approval and a verified backup.

Do not use `npm run migration:down` as a routine rollback: migration 010 deletes the owner and all sessions, while migration 011 deletes the product attribute columns and any values entered into them. Rollback must be a separately approved recovery operation with a verified backup.

After migration `010` has been applied, create the single owner account from a protected shell or secret manager:

```bash
cd /var/www/arvico_apps/backend
export OWNER_EMAIL='owner@example.com'
read -r -s OWNER_PASSWORD
export OWNER_PASSWORD
npm run auth:bootstrap
unset OWNER_EMAIL OWNER_PASSWORD
```

The command refuses to overwrite an existing owner account. Do not put credentials in Git or command-line arguments.

## Build and PM2

```bash
cd /var/www/arvico_apps/backend
npm ci
npm run build
export DATABASE_URL='postgresql://...'
pm2 start /var/www/arvico_apps/ecosystem.config.js --env production
pm2 save
pm2 startup
pm2 status
pm2 logs arvico-backend
pm2 restart arvico-backend --update-env
```

Keep `DATABASE_URL` in the service user's protected environment or an approved secret manager. Do not commit it to `ecosystem.config.js`.

## Nginx and HTTPS

Install Nginx and Certbot, point DNS first, obtain the certificate, then copy `deploy/nginx/arvicoapps.site.conf` to `/etc/nginx/sites-available/arvicoapps.site`, create the `sites-enabled` symlink, run `nginx -t`, and reload Nginx. The config serves `frontend/dist/spa`, falls back to `index.html`, and proxies `/api/` to `127.0.0.1:3001`.

Required DNS record:

```text
arvicoapps.site.  A  <VPS_PUBLIC_IPV4>
```

Verify renewal without changing production traffic:

```bash
sudo certbot renew --dry-run
```

Expose only TCP 80/443 and restricted SSH. Do not expose 3001 or PostgreSQL 5432 publicly.

## Backup

Use `scripts/backup-database.sh` with `DATABASE_URL` set in a protected shell. Store the dump, TOC, and checksum outside the application host when possible. Schedule it with a protected systemd timer or cron, retain multiple encrypted copies, and test restore into a separate empty database. The repository scripts have not been treated as proof of a successful recovery until an operator performs that test.
