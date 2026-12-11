# Progress

Sesi berikutnya: **1** (kode selesai dan lulus di lokal; tinggal push ke GitHub dan pastikan Actions lulus, lalu lanjut ke sesi 2)

## Rilis 1

- [ ] 1. Setup repo, Docker, Prisma, GitHub Actions, keamanan dasar, /health (lokal lulus; Actions belum dicek)
- [ ] 2. BE: register, verifikasi email, Redis, worker
- [ ] 3. BE: login, token, refresh token, logout, lupa password
- [ ] 4. BE: CRUD tugas
- [ ] 5. Web: akun
- [ ] 6. Web: tugas
- [ ] 7. Realtime di BE dan web
- [ ] 8. Mobile: akun
- [ ] 9. Mobile: tugas dan realtime
- [ ] 10. Rilis 1

## Rilis 2

- [ ] 11. Login Google
- [ ] 12. Foto
- [ ] 13. Deeplink
- [ ] 14. Mode gelap dan dua bahasa
- [ ] 15. Rilis 2

## Catatan antar sesi

Sesi 1 (2026-12-11):
- Versi: Node 26 LTS, NestJS 12, Prisma 7.10 (tag `latest` di npm menunjuk ke 8.0 rc, jadi tidak dipakai), Next.js 16, TypeScript 6 (TS 7 belum didukung alat test), Tailwind 4.
- API memakai ESM (`"type": "module"`, import lokal berakhiran `.js`) dan Vitest, sesuai template `ts-esm` resmi Nest 12.
- Prisma 7: URL database ada di `apps/api/prisma.config.ts`, bukan di schema. Client di-generate ke `apps/api/src/generated/prisma` (tidak di-commit), dipakai lewat `PrismaService` dengan `@prisma/adapter-pg`.
- Keamanan dasar ada di `apps/api/src/app.setup.ts` (dipakai `main.ts` dan test). Batas umum 100 request/menit. Endpoint auth wajib diberi `@Throttle({ default: { limit: 5, ttl: 60_000 } })`.
- Test e2e memakai `createTestApp()` di `apps/api/test/app.ts`. Database `todo_test` dimigrasi otomatis sebelum test.
- Service `worker` belum ada di `docker-compose.yml`; ditambahkan di sesi 2 (image sama dengan api).
- npm 11 meminta izin install script: sudah diizinkan untuk `prisma` dan `@prisma/engines` (`allowScripts` di `package.json`). Paket baru yang punya install script perlu dicek dulu.
- `overrides` di `package.json` menaikkan `effect` dan `minimatch` (paket turunan Prisma dan Nest CLI) supaya `npm audit` bersih. Hapus kalau Prisma dan Nest CLI sudah memperbaikinya.
- `next dev` membuat `apps/web/AGENTS.md` sendiri; file itu ikut di-commit.

## Usulan untuk template

- README: masukkan repo GitHub (dan `gh` atau cara push) ke daftar alat sesi 1, karena syarat selesai sesi 1 adalah test lulus di Actions.
- CLAUDE.md "jalankan app" langkah 4: selain `JWT_SECRET`, password database di `.env` juga perlu diisi acak.
- Rencana Sesi: sebutkan bahwa versi `latest` di npm bisa berupa rc atau belum didukung alat lain, jadi cek dist-tag dan kecocokan versi sebelum memasang.
