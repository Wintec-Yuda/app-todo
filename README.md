# app-todo

[![CI](https://github.com/Wintec-Yuda/app-todo/actions/workflows/ci.yml/badge.svg)](https://github.com/Wintec-Yuda/app-todo/actions/workflows/ci.yml)

Todo list untuk web dan mobile dengan satu backend: API (NestJS + Prisma + PostgreSQL), web (Next.js), mobile (Expo). Realtime pakai Socket.IO. Semua jalan lokal, tanpa layanan berbayar.

Versi **1.0.0** (Rilis 1): daftar akun dengan verifikasi email, masuk, lupa password, dan tugas (tambah, ubah, selesai, hapus) yang langsung sinkron antara web dan HP.

## Demo

Video demo (web dan HP berdampingan, memperlihatkan realtime): _menyusul_

| Daftar tugas (web) | Lebar HP (web) | Masuk |
| --- | --- | --- |
| ![Daftar tugas di web](docs/images/web-desktop.png) | ![Daftar tugas di lebar HP](docs/images/web-hp.png) | ![Halaman masuk](docs/images/web-login.png) |

## Arsitektur

```mermaid
flowchart LR
  web["Web<br/>Next.js :3001"]
  mobile["Mobile<br/>Expo (HP Android)"]
  api["API<br/>NestJS :3000<br/>REST /v1 + Socket.IO"]
  worker["Worker<br/>pengirim email"]
  db[("PostgreSQL 17")]
  redis[("Redis<br/>antrean, kode")]
  mail["Mailpit<br/>:8025"]

  web -- "HTTP (cookie) + WebSocket" --> api
  mobile -- "HTTP (Bearer) + WebSocket" --> api
  api -- Prisma --> db
  api -- "kode verifikasi, antrean email" --> redis
  redis -- BullMQ --> worker
  worker -- SMTP --> mail
```

Semua service selain mobile jalan di Docker Compose. Web dan mobile memakai skema validasi, warna tema, dan teks terjemahan yang sama dari `packages/shared`. Setiap perubahan tugas dikirim API sebagai event ke semua perangkat milik user yang sama, lalu tiap perangkat mengambil ulang daftarnya.

## Alat yang dibutuhkan

| Alat | Dipakai mulai | Cara pasang |
| --- | --- | --- |
| Git | Sesi 1 | Homebrew atau bawaan Xcode Command Line Tools |
| Node 26 LTS (versi di `.nvmrc`) | Sesi 1 | `brew install node` atau nvm |
| Docker Desktop | Sesi 1 | `brew install --cask docker` (minta password Mac) atau unduh dari docker.com; buka sekali, setujui izinnya, tunggu sampai "Engine running" |
| Expo Go di HP Android | Cek mobile setelah sesi 9 dan di akhir | Play Store; HP dan Mac di WiFi yang sama |
| Xcode dengan iPhone Simulator (opsional) | Kalau ingin cek di simulator | App Store, lalu sekali di Terminal: `sudo xcodebuild -license accept`, `sudo xcodebuild -runFirstLaunch`, `xcodebuild -downloadPlatform iOS` |
| Android Studio | Sesi 11 (Rilis 2) | Unduh dari developer.android.com |

PostgreSQL, Redis, dan Mailpit tidak perlu dipasang, karena jalan di dalam Docker.

## Cara menjalankan

Dengan Claude Code, cukup buka folder ini dan bilang **"jalankan app"**.

Pertama kali:

```
cp .env.example .env      # lalu isi nilainya
npm install
```

Di `.env`, isi `POSTGRES_PASSWORD` (dan nilai yang sama di `DATABASE_URL`) serta `JWT_SECRET` (minimal 32 karakter) dengan teks acak, misalnya hasil `openssl rand -hex 24`. Database `todo_test` untuk test dibuat otomatis saat volume database pertama kali dibuat.

Semua sekaligus (API menjalankan migrasi sendiri saat mulai; service `worker` mengirim email dari antrean):

```
docker compose up --build
```

| Bagian | Alamat |
| --- | --- |
| Web | http://localhost:3001 |
| Cek API | http://localhost:3000/health |
| Kotak email | http://localhost:8025 |

Saat ngoding (tiap perintah `npm` di terminal sendiri):

```
docker compose up -d db redis mailpit
cd apps/api && npx prisma migrate dev
cd apps/api && npm run start:dev
cd apps/api && npm run start:worker
cd apps/web && npm run dev
```

Kalau API atau web dari Docker masih jalan, hentikan dulu supaya port 3000 dan 3001 kosong dan email tidak diambil dua worker: `docker compose stop api worker web`.

Test dan cek (sama seperti di GitHub Actions):

```
npm run typecheck
npm test
npm run build
```

Test API butuh service `db`, `redis`, dan `mailpit` jalan. Test memakai database `todo_test` dan Redis database nomor 1, bukan data development. Hapus semua data database: `docker compose down -v`.

E2E web (Playwright, manual sebelum rilis). App harus sudah jalan lewat `docker compose up -d --build`; test mendaftar akun baru dan mengambil kode dari Mailpit. Sekali pertama, unduh browsernya dulu:

```
cd apps/web && npx playwright install chromium-headless-shell
cd apps/web && npm run test:e2e
```

Register dibatasi 5 request per menit, jadi beri jeda sekitar satu menit kalau E2E dijalankan berkali-kali.

Mobile di HP Android (API harus jalan di port 3000; HP dan Mac di WiFi yang sama):

1. Cari IP Mac: `ipconfig getifaddr en0`.
2. Tulis `EXPO_PUBLIC_API_URL=http://<IP Mac>:3000` di `apps/mobile/.env.local` (tidak di-commit).
3. Jalankan, lalu pindai kode QR dengan Expo Go:

```
cd apps/mobile && npx expo start
```

Di iPhone Simulator (opsional) cukup `npx expo start --ios`; tanpa `.env.local`, alamatnya `http://localhost:3000`.

Test mobile (jest-expo, tanpa service): `npm test -w @app-todo/mobile`.

## Dokumen

- Dokumen: folder `docs/` (mulai dari `docs/prd.md`)
- Gambar layar: `docs/mockup/`
- Urutan mengerjakan: `docs/rencana-sesi.md`
- Sudah sampai mana: `PROGRESS.md`

Dokumen asli: https://claude.ai/artifact/9X2HXf4jPUovJJUjxCfuoz
