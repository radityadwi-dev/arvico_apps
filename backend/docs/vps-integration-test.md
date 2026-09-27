# VPS PostgreSQL integration test

This environment is only for the `arvico_test` database. Do not use these commands for a production database or deploy the application from this VPS.

## VPS setup

First inspect the VPS operating system and PostgreSQL state. On Debian/Ubuntu, these read-only checks are safe:

```bash
cat /etc/os-release
psql --version
systemctl status postgresql --no-pager
sudo ss -ltnp | grep 5432
sudo -u postgres psql -c '\\l'
```

Only if PostgreSQL is not installed, install it with the VPS package manager, then enable its service:

```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl enable --now postgresql
```

Create a non-superuser role and the dedicated test database. Set the password interactively; never paste it into Git or shell history.

```bash
sudo -u postgres createuser --pwprompt arvico_test
sudo -u postgres createdb --owner=arvico_test arvico_test
```

Keep PostgreSQL listening only on `localhost` unless there is an explicit network requirement. Confirm `listen_addresses` is `localhost` and that no firewall rule exposes TCP 5432 publicly. Restart PostgreSQL only after changing its configuration.

## SSH tunnel from Windows PowerShell

Keep this terminal open while testing:

```powershell
ssh -N -L 5433:127.0.0.1:5432 USER@VPS_HOST
```

In a second terminal, set the secret only for the current session:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://arvico_test:PASSWORD@127.0.0.1:5433/arvico_test'
```

The project rejects a test URL whose database name is not exactly `arvico_test`.

## Migrate and run tests

From `backend`:

```powershell
npm run migration:test:up
npm test
```

The integration suite creates and drops a temporary schema inside `arvico_test`. It does not use `DATABASE_URL` and must not point to development or production.

To prove the existing-data importer against the test database only:

```powershell
npm run migrate:test:data
npm run migrate:test:data
```

The default import reads the 46 products in `frontend/src/data/mockData.ts`; its transaction seed is empty. It does not invent browser-localStorage PO or transaction data.
