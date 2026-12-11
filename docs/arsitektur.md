# Arsitektur Todo List

Satu API NestJS melayani web dan mobile: data lewat REST, kabar perubahan lewat Socket.IO.

```
Web (Next.js)  ──┐  REST + Socket.IO
                 ├───────────────────▶ API (NestJS) ──▶ PostgreSQL
Mobile (Expo)  ──┘                       │    │
                                         │    └──▶ Foto: folder lokal (Rilis 2)
                                         ▼
                                       Redis ──▶ Worker ──▶ Email (Mailpit)

Login Google (Rilis 2): web/mobile ambil ID token dari Google, API memverifikasinya
```

Rincian ada di tab ERD, API, Auth, Realtime, CDN, Deeplink, dan DevOps. Urutan membuat ada di tab Rencana Sesi.

## Stack

| Bagian | Pilihan |
| --- | --- |
| BE | NestJS, TypeScript, Prisma |
| Database | PostgreSQL |
| Auth | JWT (web: cookie httpOnly; mobile: header Authorization), password di-hash dengan bcrypt |
| Realtime | Socket.IO |
| Web | Next.js, TypeScript |
| Mobile | React Native (Expo), TypeScript |
| File | Folder lokal, dibuka lewat /uploads (Rilis 2) |
| Deeplink | Skema apptodo://, Expo Router (Rilis 2) |
| Worker | BullMQ dan Redis, email lewat SMTP ke Mailpit |
| Login sosial | Google (OpenID Connect) (Rilis 2) |
| Ambil data di web dan mobile | TanStack Query; event realtime memicu ambil ulang daftar |
| Styling | Web: Tailwind CSS; mobile: StyleSheet bawaan |
| Repo | Satu repo dengan npm workspaces |

## Struktur folder

```
app-todo/
  CLAUDE.md            aturan singkat untuk sesi coding
  PROGRESS.md          sudah sampai mana
  docs/                salinan dokumen ini
  package.json         daftar workspaces
  docker-compose.yml
  .env.example
  .nvmrc               versi Node
  .github/             GitHub Actions
  apps/
    api/               NestJS (port 3000) dan worker, Dockerfile
    web/               Next.js (port 3001), Dockerfile
    mobile/            Expo
  packages/
    shared/            dipakai web dan mobile
```

## Isi tiap aplikasi

| Bagian | Dibagi menjadi |
| --- | --- |
| `apps/api` | Modul `auth`, `users`, `tasks`, `mail`, `realtime`, `storage` |
| `apps/web` | Folder per fitur: `auth`, `tasks` |
| `apps/mobile` | Folder per fitur: `auth`, `tasks` |
| `packages/shared` | Skema validasi Zod, tipe data, teks `id.json` dan `en.json`, warna |

- Yang dipakai web dan mobile ditaruh di `packages/shared`, jangan disalin.
- BE tetap memvalidasi sendiri lewat DTO.
- `npm install` dijalankan sekali di folder utama.
