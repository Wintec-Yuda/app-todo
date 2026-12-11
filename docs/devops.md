# DevOps

Database, API, dan web dijalankan dengan satu Docker Compose; mobile (Expo) jalan langsung di Mac. Semuanya lokal, tanpa server online.

## Service

| Service | Isi | Port | Di Docker |
| --- | --- | --- | --- |
| db | PostgreSQL 17, data di volume | 5432 | Ya |
| api | NestJS | 3000 | Ya |
| web | Next.js | 3001 | Ya |
| mobile | Expo | bawaan Expo | Tidak |
| redis | Antrean dan kode verifikasi | 6379 | Ya |
| worker | Pengirim email, image sama dengan api | tidak ada | Ya |
| mailpit | Kotak email tiruan; semua email dibaca di localhost:8025 | 1025, 8025 | Ya |

## Cara menjalankan

| Mode | Perintah | Kapan |
| --- | --- | --- |
| Ngoding | `docker compose up -d db` redis mailpit, lalu `npm run start:dev` di api (worker: npm run start:worker) dan `npm run dev` di web | Sehari-hari |
| Semua | `docker compose up --build` | Demo dan cek sebelum rilis |

## Variabel .env

| Variabel | Isi |
| --- | --- |
| POSTGRES\_USER, POSTGRES\_PASSWORD, POSTGRES\_DB | Akun dan nama database |
| DATABASE\_URL | Host `localhost` saat ngoding, `db` di dalam Compose |
| JWT\_SECRET | Teks acak yang panjang |
| WEB\_ORIGIN | `http://localhost:3001` |
| NEXT\_PUBLIC\_API\_URL | `http://localhost:3000`; ditanam saat web di-build |
| EXPO\_PUBLIC\_API\_URL | Di `apps/mobile/.env.local` (Expo tidak membaca `.env` root). Kosong = `http://localhost:3000` untuk iPhone Simulator; `http://<IP Mac>:3000` untuk HP sungguhan |
| PHOTO\_URL | Alamat dasar foto: http://\<IP Mac>:3000/uploads |
| REDIS\_URL | Alamat Redis |
| SMTP\_HOST, SMTP\_PORT, SMTP\_USER, SMTP\_PASSWORD, MAIL\_FROM | Diarahkan ke Mailpit, port 1025 |
| GOOGLE\_CLIENT\_ID, NEXT\_PUBLIC\_GOOGLE\_CLIENT\_ID, EXPO\_PUBLIC\_GOOGLE\_CLIENT\_ID | Client ID web dari Google Cloud Console |

## Cek otomatis

| Bagian | Aturan |
| --- | --- |
| Test otomatis | GitHub Actions menjalankan test tiap push |
| Cek kesehatan | API punya `GET /health` (tanpa `/v1`) |

## Aturan

- File `.env` tidak di-commit; `.env.example` di-commit tanpa nilai rahasia.
- API di Compose menunggu db siap, lalu menjalankan `prisma migrate deploy`.
- Test memakai database terpisah, `todo_test`.
- `docker compose down -v` menghapus data database.
- Folder foto disimpan di volume agar tidak hilang, dan tidak di-commit.
- Build Docker memakai folder utama sebagai context, supaya `packages/shared` ikut terbawa.
- Node memakai versi LTS yang sama di `.nvmrc`, Dockerfile, dan GitHub Actions.
- Port db, redis, mailpit, dan web diikat ke 127.0.0.1; hanya API yang bisa dibuka dari HP lewat WiFi.
- HP dan Mac harus di WiFi yang sama. Kalau IP Mac berubah, ubah EXPO\_PUBLIC\_API\_URL dan PHOTO\_URL.
