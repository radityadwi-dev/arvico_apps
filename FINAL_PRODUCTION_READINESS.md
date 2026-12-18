# Final Production Readiness Audit — Arvico Apps

Tanggal audit: 18 Desember 2026  
Branch: `codex/production-remediation`  
Baseline: `main` (`d1d75bb`)  
Status: **NOT READY FOR PRODUCTION**

## Executive summary

Aplikasi sudah memiliki fondasi yang cukup untuk deployment: build backend/frontend berhasil, API bisnis diproteksi session owner dan CSRF, frontend memiliki route guard, dan perubahan domain product sudah divalidasi di level kode. Namun deployment production belum aman dilakukan.

Blocker utama:

1. Schema dan riwayat migration database production belum diverifikasi read-only. Production sudah berisi data bisnis dan migration 010/011 belum dijalankan.
2. API release ini membutuhkan tabel `owner_account`, `auth_sessions`, serta kolom `products.category`, `products.min_stock`, dan `products.price`. Tanpa perubahan schema yang disetujui, login dan sebagian besar API akan gagal.
3. `schema_migrations` production belum diketahui. Menjalankan `migration:up` sebelum riwayatnya dicocokkan berisiko mencoba migration historis 001–009 pada database yang sudah berisi data.
4. PostgreSQL integration test tidak dapat dijalankan di lingkungan audit karena `TEST_DATABASE_URL` tidak tersedia. Tidak ada bukti bahwa migration dan CRUD kompatibel dengan database production aktual.
5. PM2, Nginx, HTTPS, firewall, DNS, backup/restore, dan konfigurasi VPS belum diverifikasi atau diterapkan.

Tidak ada deployment, koneksi VPS/production, migration, reset, truncate, atau perubahan database yang dilakukan selama audit ini.

## Daftar perubahan dibandingkan `main`

Perbandingan mencakup perubahan tracked dan file baru pada working tree branch ini. `main` dan `HEAD` menunjuk commit baseline yang sama; perubahan kerja masih berada di working tree.

- Authentication owner: bcrypt password hash, session server-side, cookie HttpOnly/Secure di production, idle timeout 30 menit, absolute expiry 7 hari, CSRF token, logout, dan login rate limit.
- Semua endpoint `/api/*` bisnis memakai `requireAuth` dan mutation memakai `requireCsrfForMutation`; `/health` tetap public.
- Frontend login, logout, route guard, redirect setelah login, session expiry handling, same-origin `/api`, dan credentials cookie.
- Product fields `category`, `minStock`, dan nullable `price`, termasuk validator, repository, service, type, UI, low-stock helper, dan test.
- Perlindungan perubahan `initialStock` setelah product memiliki transaksi; penghapusan product/order yang memiliki dependency ditolak.
- Template deployment PM2 dan Nginx, deployment guide, backup/restore/verify scripts, dependency updates, dan tests.
- Migration historis 001–009 tidak diubah. Migration baru adalah 010 dan 011.

## Hasil audit keamanan

### Temuan positif

- Password tidak disimpan plaintext; bootstrap menggunakan bcrypt 12 rounds.
- Token session dan CSRF disimpan sebagai hash SHA-256 di database; token mentah hanya dikirim ke browser.
- Cookie production memakai `HttpOnly`, `Secure`, `SameSite=Lax`, dan `Path=/`.
- Mutation API mensyaratkan header `X-CSRF-Token`. GET/HEAD/OPTIONS tidak diminta CSRF.
- Semua route customer, product, production-order, dan transaction berada di bawah middleware authentication.
- Login dibatasi 10 request per 15 menit per limiter instance.
- Helmet, request body limit 1 MB, disabled `x-powered-by`, backend bind ke `127.0.0.1`, request/header timeout, dan CORS production HTTPS-only tersedia.
- Query repository menggunakan parameter binding; tidak ditemukan indikasi SQL interpolation dari input bisnis.
- CSV export men-prefix formula-like cell (`=`, `+`, `-`, `@`) untuk mengurangi risiko formula injection.

### Risiko/catatan yang masih perlu ditutup

- Rate limit login perlu diverifikasi pada deployment multi-instance/proxy dan kebijakan shared store; limiter saat ini in-memory dan PM2 diset satu instance.
- `trust proxy` diset `1`; operator harus memastikan hanya ada satu trusted reverse proxy dan tidak ada jalur publik langsung ke port 3001.
- Belum ada bukti uji browser end-to-end HTTPS untuk cookie, CSRF, logout, expiry, dan direct navigation.
- Nginx belum memasang HSTS atau Content-Security-Policy secara eksplisit. Ini bukan bukti exploit, tetapi perlu keputusan hardening sebelum go-live.
- Error handling frontend sudah menampilkan error pada area utama, tetapi belum ada bukti seluruh halaman menampilkan fallback yang aman ketika API gagal atau session expired.

## Audit frontend

- Login memakai `/api/auth/login`, `credentials: include`, CSRF token, dan tidak menyimpan session di localStorage/sessionStorage.
- Route parent dilindungi `requiresAuth`; guard memanggil `/auth/me` dan mengarahkan unauthenticated user ke `/login`.
- Response 401 memicu clear CSRF state dan redirect ke login.
- Logout memanggil endpoint server lalu membersihkan state lokal.
- Customer, product/stock, production order, transactions, reports, CSV, dan low-stock code sudah memakai service API yang sama.
- Typecheck dan unit test frontend lulus; verifikasi browser dan API melalui Nginx belum dilakukan.

## Audit CRUD dan risiko data

- Customer: validasi nama/code, duplicate handling, update; perlu uji terhadap data production aktual dan unique index existing.
- Product: CRUD, customer reference validation, SKU duplicate handling, category/minStock/price, serta guard agar initial stock tidak diubah setelah transaksi.
- Stock/transactions: transactional update/delete dan stock locking berada di service/repository; perlu integration test PostgreSQL.
- Production order: customer/product validation, multi-customer relation, duplicate PO behavior sesuai migration 008, dan delete protection terhadap transactions.
- Reports: read-only aggregation/export dari API/state frontend; hasil harus dibandingkan dengan snapshot production setelah cutover.
- Risiko perubahan data terbesar adalah migration runner yang salah mengenali histori, rollback 011 yang menghapus nilai atribut product, serta deployment app sebelum schema 010/011 tersedia.

## Audit database dan migration 010/011

### Compatibility

Migration 011 menambahkan kolom additive dengan `IF NOT EXISTS`, default aman (`category=''`, `min_stock=0`, `price=NULL`), numeric precision, dan check non-negative. Berdasarkan migration 001–009, table `products` memang sudah ada dan kolom existing yang dipakai release ini (`id`, `sku`, `description`, `customer_id`, `initial_stock`, `unit`, timestamps) konsisten.

Migration 010 menambahkan `owner_account` dengan single-row id 1 dan `auth_sessions` dengan identity id, unique token hash, CSRF hash, expiry, dan idle timestamp. Migration ini tidak memodifikasi tabel bisnis existing.

Kompatibilitas belum dapat dinyatakan lulus karena belum diketahui:

- versi PostgreSQL dan database/role production;
- apakah `schema_migrations` ada dan berisi tepat migration 001–009;
- apakah tabel/kolom 010/011 sudah pernah dibuat manual;
- locks/traffic saat `ALTER TABLE products` dijalankan;
- permission role aplikasi untuk DDL/sequence/table baru;
- constraints, indexes, extensions, dan schema selain `public` yang ada di production.

### Rollback

- Migration 010 down menghapus `auth_sessions` dan `owner_account`; ini menghapus seluruh session dan owner account.
- Migration 011 down menghapus kolom `price`, `min_stock`, dan `category`, termasuk seluruh nilai baru yang telah diinput.
- Rollback migration bukan prosedur routine dan tidak boleh dilakukan untuk mengatasi kegagalan aplikasi. Gunakan backup/restore ke database target terpisah dan cutover terkontrol.
- Jangan mengubah migration historis 001–009.

## Hasil build, test, dan dependency

- Backend `npm.cmd run build`: **PASS**.
- Backend typecheck: **PASS**.
- Backend lint: **PASS**.
- Backend tests: **8 PASS, 1 SKIP, 0 FAIL**. Test integration CRUD/stock/auth di-skip karena `TEST_DATABASE_URL` tidak tersedia; ini bukan pass.
- Backend format check: **FAIL** pada file existing yang tidak diformat menurut konfigurasi Prettier. Ini quality gate, bukan bukti kegagalan runtime.
- Frontend `npm.cmd run build`: **PASS**.
- Frontend typecheck: **PASS**.
- Frontend unit tests: **11 PASS** pada 2 file.
- Frontend lint command selesai tanpa laporan ESLint yang terlihat, tetapi script `lint:check` menjalankan Prettier tanpa `--check` dan karenanya bukan pemeriksaan read-only yang valid.
- `npm audit --omit=dev`: **0 vulnerability** pada backend dan frontend.
- Frontend full `npm audit`: **5 moderate** vulnerability pada dependency development (rantai `eslint`/`glob`/`rimraf`); `npm audit fix --force` menawarkan perubahan major dan belum dijalankan.

## Read-only checks yang wajib dilakukan di VPS sebelum deployment

Jalankan dengan kredensial terlindungi dan jangan menampilkan `DATABASE_URL`/password pada output atau ticket:

```bash
node --version
psql --version
pg_dump --version
sudo -n nginx -t
pm2 status
sudo ss -ltnp
sudo ufw status verbose
dig +short arvicoapps.site A
curl -fsS -D- http://127.0.0.1:3001/health -o /tmp/arvico-health.txt
```

Dengan `psql` ke database production, hanya query read-only:

```sql
SELECT current_database(), current_user, version();
SELECT version, applied_at FROM schema_migrations ORDER BY version;
SELECT table_schema, table_name FROM information_schema.tables
 WHERE table_schema NOT IN ('pg_catalog', 'information_schema') ORDER BY 1, 2;
SELECT column_name, data_type, is_nullable, column_default
 FROM information_schema.columns WHERE table_name IN ('products','owner_account','auth_sessions')
 ORDER BY table_name, ordinal_position;
SELECT COUNT(*) FROM customers;
SELECT COUNT(*) FROM products;
SELECT COUNT(*) FROM production_orders;
SELECT COUNT(*) FROM transactions;
SELECT COUNT(*) FROM production_order_customers;
SELECT COUNT(*) FROM owner_account;
SELECT COUNT(*) FROM auth_sessions;
```

Sebelum migration, ambil backup verified dan snapshot row count/checksum/index/FK/sequence memakai script repository. Jangan menjalankan `migration:up` sebelum owner menyetujui hasil pemeriksaan `schema_migrations`.

## Perintah deployment yang diperlukan (tidak dijalankan dalam audit)

Urutan berikut adalah runbook setelah backup, staging rehearsal, approval migration, dan maintenance window:

```bash
cd /var/www/arvico_apps
git fetch --prune origin
git checkout <release-commit>
cd backend && npm ci && npm run build
cd ../frontend && npm ci && npm run build
```

Jika hasil audit membuktikan hanya migration 010/011 yang pending, dan approval tertulis sudah ada:

```bash
cd /var/www/arvico_apps/backend
npm run migration:up
npm run auth:bootstrap
```

Lalu konfigurasi dan verifikasi service:

```bash
pm2 start /var/www/arvico_apps/ecosystem.config.js --env production
pm2 save
pm2 startup
sudo nginx -t
sudo systemctl reload nginx
sudo certbot renew --dry-run
```

Perintah migration/bootstrap di atas sengaja tidak dijalankan dalam audit ini.

## Checklist backup dan rollback

- [ ] Backup custom-format berhasil, `pg_restore --list` berhasil, checksum cocok.
- [ ] Backup disalin ke storage independen/encrypted dengan retention lebih dari satu copy.
- [ ] Restore rehearsal ke database kosong terpisah berhasil; source production tidak disentuh.
- [ ] Snapshot before berisi row counts, schema, constraints, indexes, view, dan identity sequences.
- [ ] Migration 010/011 diuji pada clone/staging yang mewakili production.
- [ ] Rollback owner, cutover DNS/Nginx, dan kontak on-call disepakati.
- [ ] VPS lama dan database lama tidak dihapus sampai verifikasi cutover selesai.
- [ ] Jika gagal, hentikan write pada target, simpan log/backup, dan arahkan traffic kembali ke VPS lama; jangan menjalankan down migration secara spontan.

## Checklist verifikasi setelah deployment

- [ ] `GET /health` berhasil lokal dan melalui HTTPS publik.
- [ ] HTTP redirect ke HTTPS dan certificate hostname valid.
- [ ] Login owner berhasil; cookie tidak memiliki `Secure` yang hilang, dan tidak ada secret di response/log.
- [ ] Logout, refresh, idle expiry, absolute expiry, CSRF rejection, dan login rate limit diverifikasi.
- [ ] Direct navigation seluruh route SPA tidak 404.
- [ ] CRUD customer/product/order/transaction diuji dengan record uji yang disepakati, lalu dibersihkan hanya jika aman dan disetujui.
- [ ] Product category/minStock/price, low-stock report, stock IN/OUT, dan report/export diverifikasi.
- [ ] Snapshot row counts dan data bisnis penting dibandingkan dengan before snapshot.
- [ ] PM2 restart/reboot persistence, Nginx logs, application logs, disk, memory, dan backup schedule diverifikasi.
- [ ] Port publik hanya SSH terbatas, 80, dan 443; 3001 serta 5432 tidak exposed.

## Kesimpulan dan blocker

Status final: **NOT READY FOR PRODUCTION**.

Blocker harus ditutup sebelum go-live:

1. Verifikasi read-only schema/migration history production dan pastikan runner tidak akan menyentuh 001–009.
2. Backup verified dan restore rehearsal ke target terpisah.
3. Approval dan rehearsal untuk migration 010/011; setelah itu bootstrap owner secara aman.
4. PostgreSQL integration test pada clone/staging dengan `TEST_DATABASE_URL`.
5. Verifikasi aktual PM2, Nginx, HTTPS, DNS, firewall, same-origin `/api`, dan restart persistence di VPS.
6. Tutup atau terima secara eksplisit 5 moderate dev-dependency findings dan quality gate format check.

Karena item database, integration test, dan deployment verification belum terbukti, audit ini tidak menyatakan aplikasi READY.
