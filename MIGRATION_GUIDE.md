# Arvico Apps — Audit dan Preparation Migrasi VPS/PostgreSQL

Status: audit repository read-only, diperbarui 17 November 2026. Tidak ada koneksi VPS, restore, atau migration database yang dijalankan.

## Kondisi arsitektur saat ini

- `frontend/`: Vue 3 + Quasar + Pinia, SPA dengan Vue Router `history`.
- `backend/`: Node.js + TypeScript + Express; PostgreSQL melalui package `pg`.
- Backend membaca `DATABASE_URL`; pool maksimum 10 koneksi. Build: `npm run build`; production: `npm start` (`node dist/server.js`).
- Default backend adalah `PORT=3001`, `CORS_ORIGIN=http://localhost:9000`, dan `NODE_ENV=development`. Production menolak wildcard CORS.
- Frontend menggunakan same-origin `/api`; `VITE_API_BASE_URL` hanya menerima path lokal dan tidak lagi memiliki fallback port 2201.
- Template PM2 dan Nginx tersedia di `ecosystem.config.js` dan `deploy/nginx/arvicoapps.site.conf`; keduanya belum diterapkan ke VPS.
- Tidak ditemukan penggunaan `localStorage`, `sessionStorage`, IndexedDB, atau cookie. State aplikasi dimuat melalui API. `frontend/src/data/mockData.ts` adalah data seed/import, bukan bukti data production browser.

## Database audit

Environment yang teridentifikasi:

| Variable | Wajib | Keterangan |
|---|---:|---|
| `DATABASE_URL` | Ya untuk server/migration | URL PostgreSQL; nama database berasal dari path URL |
| `NODE_ENV` | Tidak | `development`, `test`, atau `production` |
| `PORT` | Tidak | Default 3001 |
| `CORS_ORIGIN` | Tidak | Daftar origin dipisahkan koma; wildcard ditolak di production |
| `TEST_DATABASE_URL` | Hanya test | Harus mengarah ke database bernama `arvico_test` |

Nama database production, versi PostgreSQL, ukuran database, jumlah data, dan migration terakhir **belum diketahui** karena tidak ada koneksi VPS/database pada tahap ini. Contoh lokal menyebut `arvico`, tetapi itu bukan bukti konfigurasi production.

Migration historis `001_initial.sql` sampai `009_production_order_customers.sql` tidak diubah. Migration baru `010_owner_auth_sessions.sql` dan `011_product_attributes.sql` menambahkan auth/session serta atribut product. Runner: `npm run migration:up`, `npm run migration:down`, dan mode test. Migration 005 tidak reversible dan mengubah master customer; jangan menjalankan migration production sebagai bagian dari restore.

Schema yang didefinisikan migration:

- `customers`: identity PK, unique `code`, unique lower-case `name`, unique `customer_code`, index `name`.
- `products`: identity PK, unique `sku`, FK `customer_id -> customers.id` (`ON DELETE SET NULL`), check stok non-negatif, `category`, non-negative `min_stock`, nullable non-negative reference `price`, index SKU.
- `production_orders`: identity PK, FK customer/product (`ON DELETE RESTRICT`), check quantity/pricing fields, index customer/product/PO. Migration 008 menghapus unique constraint PO sehingga duplikat diperbolehkan.
- `transactions`: identity PK, FK product dan optional production order (`ON DELETE RESTRICT`), check type `IN/OUT` dan quantity positif, index product/order/date/type.
- `production_order_customers`: relasi many-to-many, composite PK, FK order cascade dan customer restrict, index customer.
- View `product_stock` menghitung stok dari `initial_stock` dan transaksi.
- `schema_migrations` dibuat runner TypeScript. Identity columns memiliki sequence internal; nilai sequence aktual harus diverifikasi di database.
- `owner_account` dan `auth_sessions` ditambahkan oleh migration 010; session hanya valid jika owner row masih ada, belum idle lebih dari 30 menit, dan belum melewati expiry absolut tujuh hari.

## Backup dan restore

Script yang ditambahkan:

- `scripts/backup-database.sh`: `pg_dump` custom format, directory `700`, artifact `600`, tidak overwrite file, `pg_restore --list`, ukuran, dan SHA-256.
- `scripts/restore-database.sh`: verifikasi SHA-256, target identity/emptiness check, konfirmasi `RESTORE_ARVICO`, tanpa `DROP DATABASE`, tanpa `--clean`, dan `--exit-on-error`.
- `scripts/verify-database.sh`: snapshot jumlah baris tanpa membandingkan nama database, view, foreign key, index, dan identity sequence; tidak overwrite snapshot.

### Password dan `.pgpass`

Jangan menaruh password di command, environment yang persisten, dokumentasi, atau Git. Gunakan `~/.pgpass` pada host yang menjalankan `pg_dump`, `psql`, atau `pg_restore`:

```bash
install -m 600 /dev/null ~/.pgpass
printf '%s\n' 'HOST:5432:DBNAME:DBUSER:PASSWORD' >> ~/.pgpass
```

Ganti placeholder dengan nilai aktual secara aman dan pastikan file hanya dapat dibaca oleh user operator. Untuk koneksi lokal, format host/port/database/user harus cocok dengan connection URL. Hapus atau rotasi entry `.pgpass` setelah pekerjaan selesai sesuai kebijakan keamanan.

### Kompatibilitas PostgreSQL

Sebelum backup/restore, catat versi client dan server tanpa membocorkan secret:

```bash
psql --version
pg_dump --version
psql "$DATABASE_URL" -Atc 'SHOW server_version;'
```

Pastikan major version target kompatibel dengan source dan tool `pg_dump` tidak lebih tua dari server source. Jika major version berbeda, uji restore pada database kosong/staging terlebih dahulu dan gunakan tool PostgreSQL yang disetujui operator.

### Backup VPS lama

Gunakan lokasi absolut di luar repository dan, idealnya, filesystem atau perangkat independen dari VPS aplikasi:

```bash
export DATABASE_URL='postgresql://USER@HOST:5432/DBNAME'
export BACKUP_DIR='/var/backups/arvico-postgresql'
./scripts/verify-database.sh "$BACKUP_DIR/before.tsv"
./scripts/backup-database.sh
sha256sum -c "$BACKUP_DIR"/*.dump.sha256
```

Salin `.dump`, `.toc`, `.sha256`, dan snapshot ke perangkat penyimpanan independen yang aksesnya terbatas. Jangan menyimpan backup di repository, directory deployment aplikasi, atau satu-satunya disk VPS.

### Restore VPS baru

Restore **hanya** ke database baru yang kosong. Script menolak target yang memiliki user object dan tidak melakukan cleanup otomatis.

```bash
export DATABASE_URL='postgresql://APP_USER@127.0.0.1:5432/ARVICO_NEW'
export BACKUP_FILE='/var/backups/arvico-postgresql/arvico-YYYYMMDDTHHMMSSZ.dump'
export BACKUP_SHA256_FILE="$BACKUP_FILE.sha256"
export PRODUCTION_DATABASE_NAME='NAMA_DATABASE_PRODUCTION'
export PRODUCTION_DATABASE_HOST='HOST_PRODUCTION'
sha256sum -c "$BACKUP_SHA256_FILE"
./scripts/restore-database.sh
./scripts/verify-database.sh /var/backups/arvico-postgresql/after.tsv /var/backups/arvico-postgresql/before.tsv
```

Jika checksum tidak cocok, jangan lanjutkan. Restore dapat gagal setelah sebagian object/data dibuat; script tidak menghapus sisa tersebut. Jangan mengatasinya dengan opsi destructive. PostgreSQL sebaiknya tidak membuka port 5432 ke Internet.

## Persiapan VPS dan deployment

1. Provision Ubuntu 24.04, user deploy non-root, Node.js yang memenuhi backend `>=22` dan frontend `>=22.12`/versi yang dipilih setelah uji, PostgreSQL, Nginx, Certbot, dan PM2.
2. Siapkan role aplikasi non-superuser dan database target. Verifikasi versi, disk, RAM, dan ukuran backup terhadap target 2 vCPU/2 GB/40 GB.
3. Checkout commit release; jalankan `npm ci` di `backend` dan `frontend`.
4. Backend env di luar Git: `NODE_ENV=production`, `PORT=3001`, `DATABASE_URL=...`, `CORS_ORIGIN=https://arvicoapps.site`.
5. Build backend lalu gunakan `ecosystem.config.js` untuk PM2. Owner account dibuat hanya melalui `npm run auth:bootstrap` setelah migration auth disetujui dan diterapkan.
6. Build frontend dengan default same-origin `/api`. Sajikan `frontend/dist/spa` via Nginx dan fallback route ke `index.html`.
7. Gunakan template Nginx sebagai TLS terminator, static server, dan reverse proxy `/api/` ke `127.0.0.1:3001`; `/health` diteruskan untuk health check.
8. Firewall publik yang direkomendasikan: SSH terbatas, TCP 80 untuk ACME/redirect, TCP 443 untuk aplikasi. Jangan expose 3001/5432 publik bila Nginx menjadi proxy.
9. Arahkan DNS `arvicoapps.site` ke IP baru hanya setelah backup, restore, dan checklist lulus; pasang/validasi SSL setelah DNS siap.

## Checklist pengujian

- [ ] `.dump` lolos `pg_restore --list`.
- [ ] SHA-256 backup cocok dengan file `.sha256` pada source dan target.
- [ ] Versi PostgreSQL source, client, dan target kompatibel.
- [ ] Snapshot before/after row counts cocok untuk semua tabel aplikasi.
- [ ] `schema_migrations`, FK, view `product_stock`, index, dan sequence diverifikasi.
- [ ] Kesamaan jumlah record dipahami hanya sebagai pemeriksaan kuantitas; bukan bukti semua isi data identik.
- [ ] `GET /health` berhasil via localhost dan URL publik.
- [ ] CORS hanya mengizinkan origin production.
- [ ] CRUD customer/product/order/transaction, stok, report, dan export diuji.
- [ ] Direct navigation semua route Vue tidak 404.
- [ ] HTTPS, redirect HTTP, renewal sertifikat, PM2 restart/reboot, dan log diuji.
- [ ] Port publik sesuai kebijakan.

## Rollback plan

Jangan matikan VPS lama sampai verifikasi pasca-cutover selesai. Jika gagal, arahkan DNS/Nginx kembali ke VPS lama, hentikan write ke target baru bila perlu, dan investigasi log. Simpan backup asli dan snapshot. Jangan menghapus database lama. Restore ulang hanya ke database target khusus dengan persetujuan eksplisit.

## Informasi yang belum diketahui

IP dan akses VPS, nama database/role production, versi dan ukuran PostgreSQL, port backend aktual (source menunjukkan 3001, fallback frontend 2201), konfigurasi Nginx/PM2/SSL/DNS lama, data di luar PostgreSQL, jadwal downtime, serta kebutuhan rollback harus dikonfirmasi oleh operator.
