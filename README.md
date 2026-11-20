# Fitness Tracker API

REST API Express.js + Prisma untuk aplikasi mobile, dengan MySQL, autentikasi Bearer JWT, dan refresh token yang dirotasi.

## Menjalankan

Persyaratan: Node.js 20.19 atau lebih baru dan MySQL 8+.

1. Buat database MySQL:

   ```sql
   CREATE DATABASE fitness_tracker CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Salin `.env.example` menjadi `.env`, lalu isi kredensial MySQL dan `JWT_ACCESS_SECRET`. Buat secret acak dengan:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
   ```

   Masukkan hasilnya ke `JWT_ACCESS_SECRET`. Encode karakter khusus pada username/password MySQL di URL. Jangan gunakan secret contoh untuk production.

3. Pasang dependency, terapkan migrasi, generate Prisma Client, lalu jalankan server:

   ```powershell
   npm install
   npm run db:deploy
   npm run db:generate
   npm run dev
   ```

Server berjalan di `http://localhost:3000`. Endpoint `/health` memeriksa koneksi database. Kredensial database tidak boleh dibagikan ke aplikasi mobile.

## Autentikasi mobile

- `POST /api/auth/register` — membuat akun dan mengembalikan access/refresh token.
- `POST /api/auth/login` — login menggunakan email dan password.
- `POST /api/auth/refresh` — menukar refresh token dengan pasangan token baru; refresh token lama langsung dicabut.
- `POST /api/auth/logout` — mencabut refresh token.
- `GET /api/auth/me` — mengambil profil akun saat ini.

Register menerima `nama`, `email`, dan `password`; field profil pada diagram boleh dikirim saat register atau diubah kemudian. Password di-hash dengan bcrypt. Simpan refresh token di secure storage perangkat (Keychain/Keystore), bukan penyimpanan biasa.

Kirim access token pada endpoint terlindungi:

```http
Authorization: Bearer <access_token>
```

Access token berlaku 900 detik secara default; refresh token berlaku 30 hari. Masa berlaku dapat diubah melalui `ACCESS_TOKEN_TTL_SECONDS` dan `REFRESH_TOKEN_DAYS`.

## CRUD

Semua endpoint resource memerlukan autentikasi. Akun hanya dapat melihat, mengubah, dan menghapus profil serta catatannya sendiri. Pembuatan akun hanya melalui `/api/auth/register`; endpoint `/api/users` menampilkan profil sendiri dan mendukung pembaruan serta penghapusan akun. Daftar makanan dan latihan adalah katalog bersama yang dapat dibaca dan dikelola melalui aplikasi oleh setiap pengguna yang login.

Setiap resource menyediakan `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, dan `DELETE /:id`.

| Resource | URL |
| --- | --- |
| Users | `/api/users` |
| Workout logs | `/api/workout_logs` |
| Workout log items | `/api/workout_log_items` |
| Exercises | `/api/exercises` |
| Nutrition logs | `/api/nutrition_logs` |
| Nutrition log items | `/api/nutrition_log_items` |
| Foods | `/api/foods` |
| Body weight logs | `/api/body_weight_logs` |

List mendukung `page` (default `1`) dan `limit` (default `50`, maksimum `100`). Tanggal dikirim sebagai `YYYY-MM-DD`. Field desimal dikirim sebagai angka JSON dan dikembalikan sebagai string untuk menjaga presisi. Password hash dan refresh token hash tidak dikembalikan.

Enum yang tercantum di diagram divalidasi sebagai berikut: `jenis_kelamin` (`L`, `P`), `tujuan` (`cutting`, `bulking`, `maintain`), dan `waktu_makan` (`sarapan`, `siang`, `malam`, `snack`). Field `role` dihapus karena semua akun memiliki hak akses yang sama. Pilihan `level_aktivitas` dan `kategori` tidak terlihat di diagram, jadi disimpan sebagai string.

Jika database sudah menjalankan migrasi awal, deploy migrasi baru dengan `npm run db:deploy`. Migrasi tersebut menormalisasi akun lama lalu menghapus kolom `role`.

## Contoh register

```json
{
  "nama": "Budi",
  "email": "budi@example.com",
  "password": "rahasia123",
  "jenis_kelamin": "L",
  "tanggal_lahir": "1995-05-12",
  "tinggi_cm": 172.5,
  "level_aktivitas": "moderate",
  "tujuan": "maintain",
  "target_kalori": 2200,
  "target_protein": 120,
  "target_karbo": 250,
  "target_lemak": 70
}
```

Jalankan `npm test` untuk tes yang tersedia.
Tes middleware dan validasi berjalan tanpa database. Tes integrasi MySQL hanya dijalankan secara eksplisit pada database uji dengan:

```powershell
$env:RUN_MYSQL_INTEGRATION_TESTS = "1"
npm test
```
