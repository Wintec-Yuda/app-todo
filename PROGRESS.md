# Progress

Sesi berikutnya: **8**

## Rilis 1

- [x] 1. Setup repo, Docker, Prisma, GitHub Actions, keamanan dasar, /health
- [x] 2. BE: register, verifikasi email, Redis, worker
- [x] 3. BE: login, token, refresh token, logout, lupa password
- [x] 4. BE: CRUD tugas
- [x] 5. Web: akun
- [x] 6. Web: tugas
- [x] 7. Realtime di BE dan web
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
- Repo: https://github.com/Wintec-Yuda/app-todo (branch `main`). Actions lulus di run pertama.
- Versi: Node 26 LTS, NestJS 12, Prisma 7.10 (tag `latest` di npm menunjuk ke 8.0 rc, jadi tidak dipakai), Next.js 16, TypeScript 6 (TS 7 belum didukung alat test), Tailwind 4.
- API memakai ESM (`"type": "module"`, import lokal berakhiran `.js`) dan Vitest, sesuai template `ts-esm` resmi Nest 12.
- Prisma 7: URL database ada di `apps/api/prisma.config.ts`, bukan di schema. Client di-generate ke `apps/api/src/generated/prisma` (tidak di-commit), dipakai lewat `PrismaService` dengan `@prisma/adapter-pg`.
- Keamanan dasar ada di `apps/api/src/app.setup.ts` (dipakai `main.ts` dan test). Batas umum 100 request/menit. Endpoint auth wajib diberi `@Throttle({ default: { limit: 5, ttl: 60_000 } })`.
- Test e2e memakai `createTestApp()` di `apps/api/test/app.ts`. Database `todo_test` dimigrasi otomatis sebelum test.
- Service `worker` belum ada di `docker-compose.yml`; ditambahkan di sesi 2 (image sama dengan api).
- npm 11 meminta izin install script: sudah diizinkan untuk `prisma` dan `@prisma/engines` (`allowScripts` di `package.json`). Paket baru yang punya install script perlu dicek dulu.
- `overrides` di `package.json` menaikkan `effect` dan `minimatch` (paket turunan Prisma dan Nest CLI) supaya `npm audit` bersih. Hapus kalau Prisma dan Nest CLI sudah memperbaikinya.
- `next dev` membuat `apps/web/AGENTS.md` sendiri; file itu ikut di-commit.

Sesi 2 (2026-12-11):
- Endpoint: `POST /v1/auth/register`, `/verify-email`, `/resend-code`, masing-masing 5 request per menit (`AUTH_THROTTLE` di `auth.controller.ts`).
- `verify-email` sekarang hanya menjawab `{ user }`. Sesi 3 menambah token (cookie web, body mobile) supaya jawabannya sama seperti login.
- Kode di Redis lewat `VerificationCodeService` (`issue`/`consume`, purpose `verify` atau `reset`). Sesi 3 tinggal memakai purpose `reset` untuk lupa password; jeda 60 detik dan 5 kali salah sudah ditangani di sana.
- Antrean email: `MailQueue` (API) dan `MailProcessor` (worker, `src/worker.ts`). Jenis email baru ditambah di `mail.types.ts` dan `mail.templates.ts` (id dan en).
- Semua error lewat `ApiExceptionFilter`, bentuk `{ statusCode, code, message, error }`. Lempar `ApiException(status, code, message)`. Kode `NOT_FOUND` dan `PAYLOAD_TOO_LARGE` ditambahkan ke docs/api.md.
- Password di-hash dengan `bcryptjs` (12 round), bukan `bcrypt` native, supaya tanpa install script. `msgpackr-extract` (turunan bullmq) ditolak di `allowScripts`; bullmq memakai versi JS.
- Test: `createTestApp({ throttle: false, mailQueue: new FakeMailQueue() })` dan `resetData(app)` di `test/app.ts`. Redis test memakai database nomor 1. Test worker mengirim email sungguhan ke Mailpit, jadi `redis` dan `mailpit` harus jalan (di Actions sudah ditambahkan sebagai service).
- Service `worker` ada di `docker-compose.yml` (image `app-todo-api`, perintah `node dist/worker.js`). Dicek manual: register lewat Docker, kode masuk di Mailpit, verifikasi berhasil.

Sesi 3 (2026-12-11):
- Endpoint baru: `login`, `refresh`, `logout`, `forgot-password`, `verify-reset-code`, `reset-password`. `verify-email` sekarang menjawab seperti login (cookie web atau token di body mobile).
- Batas 5 per menit (`AUTH_THROTTLE`) dipasang di login, register, verify-email, resend-code, forgot-password, verify-reset-code, dan reset-password. Refresh dan logout memakai batas umum.
- Token: `TokenService` (`token.service.ts`). JWT HS256 dari `@nestjs/jwt` dengan `JWT_SECRET`, isinya `{ sub }`. Refresh token disimpan sebagai hash SHA-256 di `refresh_tokens`. Satu login membuat satu `family_id`; token lama dalam 10 detik tetap ditukar selama family masih aktif, dan sesudah 10 detik seluruh family dicabut.
- Cookie web dan header mobile diatur di `session-transport.ts`: cookie `access_token` (path `/`) dan `refresh_token` (path `/v1/auth`). Mobile memakai `Authorization: Bearer`. Web hanya membaca cookie, mobile hanya membaca body. Rincian ini ditambahkan ke docs/api.md, termasuk body web `/auth/refresh` = `{}`.
- Sesi 4: endpoint tugas memakai `@UseGuards(AccessTokenGuard)` dan `@CurrentUser()` dari `auth/access-token.guard.ts`, lalu `imports: [AuthModule]` di modul tugas. Guard menjawab 401 `UNAUTHORIZED`.
- resetToken disimpan di Redis (`ResetTokenService`, kunci `reset-token:<hash>`, 10 menit, `GETDEL` supaya sekali pakai). Email `reset-password` sudah ada dalam bahasa id dan en.
- Test: `createTestApp({ imports: [...] })` bisa memasang modul khusus test. `auth-session.e2e-spec.ts` memakai controller uji `/v1/test-protected` untuk mengetes guard. `FakeMailQueue.lastCodeFor(email, type)` bisa disaring per jenis email.
- Paket baru: `@nestjs/jwt` 12 dan `cookie-parser`, keduanya tanpa install script; `npm audit` bersih. Dicek manual lewat Docker: daftar, verifikasi (cookie), refresh, lupa password lewat Mailpit, reset, refresh lama ditolak, lalu login dengan password baru.
- Belum ada: baris `refresh_tokens` yang sudah dicabut atau kedaluwarsa tidak pernah dihapus. Ini tidak ada di docs; bisa ditambahkan kalau tabelnya membesar.

Sesi 4 (2026-12-11):
- Endpoint: `GET/POST /v1/tasks`, `GET/PATCH/DELETE /v1/tasks/:id` di `src/tasks/`. Semua memakai `AccessTokenGuard` dan batas umum 100 per menit.
- Hak akses: setiap query memakai `where: { id, userId }` dalam satu query (`findFirst`, `updateManyAndReturn`, `deleteMany`), jadi tidak ada jeda antara cek pemilik dan ubah. Tugas milik user lain, tidak ada, atau id bukan uuid dijawab 404 `TASK_NOT_FOUND` yang sama.
- Urutan daftar: `done` naik, `createdAt` turun, lalu `id` supaya urutan tetap kalau waktunya sama.
- Bentuk response lewat `toTaskView()` di `tasks.service.ts`; `photoUrl` selalu `null` sampai sesi 12. Sesi 7 (realtime) bisa memakai `TaskView` yang sama untuk isi event.
- `UpdateTaskDto` memakai `ValidateIf` (bukan `IsOptional`) supaya `null` ditolak. Syarat "minimal title atau done" dicek di controller dengan `BadRequestException([...])`, jadi bentuknya sama dengan error validasi. Aturan ini ditambahkan ke docs/api.md.
- Test: `test/tasks.e2e-spec.ts` (20 test). Dicek manual lewat Docker: daftar, verifikasi, tambah, tandai selesai, daftar, PATCH kosong ditolak, tanpa token ditolak, hapus.
- Tidak ada paket baru; `npm audit` bersih.
- Di Mac ini `python3` belum bisa dipakai sebelum lisensi Xcode disetujui (`sudo xcodebuild -license`). Untuk skrip kecil pakai `node`.

Sesi 5 (2026-12-11):
- Layar akun web: `/login`, `/register`, `/verify`, `/forgot-password`, `/reset-code`, `/new-password` (route group `(auth)`). Isi layar ada di `apps/web/src/screens/`, `page.tsx` hanya membungkusnya. `/` dialihkan ke `/tasks`.
- `/tasks` baru berisi pemeriksaan sesi (memanggil `GET /v1/tasks`), judul, dan menu Pengaturan > Keluar. Sesi 6 mengisi daftar tugas di `screens/tasks.tsx` dan bisa memakai hasil `api.listTasks()` yang sudah dipanggil di sana.
- Klien API: `apps/web/src/lib/api.ts`. Semua request `credentials: 'include'` (cookie dari API; web tidak memegang token). Request yang perlu token lewat `authed()`: 401 -> satu kali `/auth/refresh` (dipakai bersama kalau bersamaan) -> ulang; masih 401 -> `SessionExpiredError` -> layar membawa user ke `/login`. Sesi 6 tinggal menambah endpoint tugas ke objek `api`.
- Data antarlayar akun (email, password, resetToken) disimpan di memori lewat `AuthFlowProvider` di `(auth)/layout.tsx`, tidak di storage. Kalau halaman Verifikasi, Kode reset, atau Password baru dimuat ulang, user dikembalikan ke awal alur.
- `packages/shared` sekarang berisi skema Zod (pesan error berupa kunci terjemahan, misalnya `validation.passwordMin`), warna tema (`colors.ts`), dan teks `i18n/id.json` serta `en.json`. Mobile (sesi 8) memakai yang sama. Shared punya test sendiri (`npm test -w @app-todo/shared`), termasuk cek kunci id dan en sama.
- Warna web: CSS variable di `globals.css` dengan nama Tailwind `bg-background`, `bg-surface`, `text-foreground`, `text-muted`, `bg-primary`, `text-on-primary`, `text-danger`, `border-border`, `border-input-border`, `bg-disabled`. Test memastikan nilainya sama dengan `colors.ts`.
- i18n: `next-intl` tanpa routing, bahasa tetap `id` di `src/i18n/request.ts`; klien API mengirim `Accept-Language: id`. Sesi 14 tinggal memilih bahasa di sana.
- Komponen: `Button`, `TextField`, `PasswordField`, `CodeField`, `FormError`, `FormNotice` (`components/fields.tsx`), ikon SVG sendiri di `components/icons.tsx`.
- Test web: Vitest + Testing Library + jsdom (`npm test -w @app-todo/web`, 47 test, tanpa service). Router Next ditiru di `src/test/setup.ts`; `renderScreen(ui, flow)` di `src/test/render.tsx`. Actions sekarang juga menjalankan test shared dan web. Playwright belum dipasang (sesi 6).
- Web harus mencantumkan `"@app-todo/shared": "*"` di dependencies, karena `npm ci -w @app-todo/web` di Dockerfile hanya menautkan workspace yang dideklarasikan.
- Paket baru: next-intl, react-hook-form, zod 4, @hookform/resolvers, vitest 4, @testing-library/*, jsdom. Install script `@parcel/watcher` (dari next-intl) dan `@swc/core` ditolak di `allowScripts`; keduanya memakai paket biner per platform. `npm audit` bersih.
- Dicek manual lewat Docker (web di-build ulang): daftar, kode dari Mailpit, masuk ke `/tasks`, muat ulang tetap masuk, Keluar, `/tasks` kembali ke Login, lupa password, kode reset, password baru, password lama ditolak, password baru diterima.

Sesi 6 (2026-12-11):
- Layar: `/tasks` (daftar, tambah, centang, ubah di baris, hapus dengan konfirmasi) di `screens/tasks.tsx`, dan `/tasks/[id]` (detail, Ubah, Hapus) di `screens/task-detail.tsx`. Komponen bersama (form judul, konfirmasi hapus, status, pesan di bawah layar) di `components/task-parts.tsx`.
- Centang dan hapus langsung mengubah daftar lalu dikembalikan kalau API gagal; tambah dan ubah menunggu API (tombol loading). `TASK_NOT_FOUND` saat aksi: tugas dibuang dari daftar dengan pesan "Tugas sudah dihapus". Di detail: pesan itu, lalu kembali ke daftar setelah 1,5 detik (`GONE_REDIRECT_MS`).
- Sesi 7 (realtime): daftar disimpan di state `tasks` di `TasksScreen` dan selalu diurutkan dengan `sortTasks()` (`lib/api.ts`, urutan sama dengan API). Event tinggal memakai pola yang sama: ganti/tambah lalu `sortTasks`, atau buang per id. Tulisan "Menyambung lagi…" belum dibuat. Detail bisa memakai `setState({ status: 'gone' })` untuk tugas yang dihapus di perangkat lain.
- Klien API: `getTask`, `createTask`, `updateTask`, `deleteTask`, `isTaskGone()`, `sortTasks()`. Skema judul `taskTitleSchema`/`taskFormSchema` (`TITLE_MAX`) ada di `packages/shared`, dipakai juga oleh mobile.
- Input tambah yang masih kosong tidak menampilkan error saat ditinggalkan (hanya kalau user sudah mengisi), supaya sesudah menambah tidak muncul "Judul wajib diisi". Tombol Tambah tetap nonaktif.
- `TextField` punya `hideLabel` (label hanya untuk pembaca layar). Ikon baru: `PencilIcon`, `TrashIcon`, `PlusIcon`, `ChevronLeftIcon`.
- Test: 78 test komponen web (tanpa service). E2E Playwright di `apps/web/e2e/` (`npm run test:e2e -w @app-todo/web`) memakai app di Docker dan Mailpit; tidak dijalankan di Actions (docs/testing.md: manual sebelum rilis). Hanya satu test karena register dibatasi 5 per menit.
- Paket baru: `@playwright/test` 1.66 (tanpa install script). Browser diunduh dengan `npx playwright install chromium-headless-shell` ke `~/Library/Caches/ms-playwright`. `npm audit` bersih. `test-results/` dan `playwright-report/` di-ignore.
- Dicek manual lewat Docker (web di-build ulang) dengan screenshot: kosong, daftar, ubah di baris, konfirmasi hapus, detail, dan lebar 390 px.

Sesi 7 (2026-12-11):
- API: `src/realtime/realtime.gateway.ts` (modul `RealtimeModule`, di server HTTP yang sama). `TasksService` memanggil `notifyTask(userId, event, taskId)` setelah create, update, dan delete berhasil. Rincian koneksi dan aturan client ditambahkan ke docs/realtime.md (bagian Rincian).
- Token koneksi dibaca `readSocketToken()`: `auth.token` (mobile) atau cookie `access_token` hanya kalau `Origin` sama dengan `WEB_ORIGIN`. Ditolak: `connect_error` dengan pesan `UNAUTHORIZED`. Server memutus koneksi saat JWT habis (`verifyAccessToken` sekarang juga mengembalikan `exp`).
- Sesi 9 (mobile): pakai `socket.io-client` dengan `transports: ['websocket']` dan `auth: { token }`; saat menyambung lagi sesudah refresh, perbarui `socket.auth` dengan token baru sebelum `connect()`. Logika web di `apps/web/src/lib/realtime.ts` (`connectRealtime`) bisa jadi contoh: tersambung -> ambil ulang, ditolak atau diputus server -> refresh lalu sambung, refresh 401 -> Login, gagal jaringan -> coba lagi setelah 5 detik.
- Web: `useRealtime()` dipakai di `TasksScreen` dan `TaskDetailScreen` (masing-masing satu koneksi selama layar terbuka). Daftar diambil ulang diam-diam lewat `sync()` (event selama request digabung). Tugas yang sedang dicentang atau dihapus disimpan di `pending` dan memakai versi lokal. Tugas yang sedang diubah lalu dihapus di perangkat lain: form ditutup dengan pesan "Tugas sudah dihapus". Detail: `task:deleted` untuk tugas itu -> status `gone`; `task:updated` -> ambil ulang tanpa menimpa form Ubah. Logout memutus koneksi sebelum memanggil API.
- "Menyambung lagi…" (`ReconnectingNotice`, kunci `tasks.reconnecting` id dan en) tampil saat koneksi putus atau gagal.
- `refreshSession()` di `lib/api.ts` sekarang diekspor dan menjawab `'ok' | 'expired' | 'error'`; hanya 401 yang dianggap sesi habis.
- Test: API `test/realtime.e2e-spec.ts` (11 test: tolak token, cookie dan origin, putus saat token habis, event hanya ke pemilik, data sudah tersimpan saat event, aksi gagal tanpa event). Web: `lib/realtime.test.ts` dan test realtime di kedua layar memakai `FakeSocket` (`src/test/socket.ts`, di-mock di `setup.ts` untuk semua test). Total API 142, web 102, shared 12. E2E Playwright ditambah langkah dua tab (tambah, centang, hapus saat detail terbuka) dan lulus.
- Paket baru: `@nestjs/websockets` dan `@nestjs/platform-socket.io` 12.6, `socket.io` 4.8 (API), `socket.io-client` 4.8 (web, dan devDependency API untuk test). Tanpa install script. `engine.io-client` mengunci `ws` 8.21 yang punya celah; `overrides` menaikkan `ws` ke ^8.23.2 (`npm ls` menandainya "invalid", tetapi `npm ci` dan `npm audit` bersih). Hapus override kalau socket.io-client sudah memperbaikinya.
- Dicek manual lewat Docker (api, worker, web di-build ulang) dengan dua tab: tambah, centang, hapus saat detail terbuka, dan API dimatikan lalu dinyalakan ("Menyambung lagi…" tampil, lalu daftar dimuat ulang).
- Belum ada: koneksi di perangkat lain tidak diputus saat logout atau reset password; berhenti sendiri paling lama 15 menit kemudian (dicatat di docs/realtime.md).

Sebelum sesi 8 (2026-12-11, pesan user):
- Cek mobile (sesi 8, 9, dan seterusnya) memakai iPhone Simulator dari Xcode, bukan HP fisik atau Android. Syarat "di HP" pada sesi mobile dicek di iPhone Simulator.
- Kondisi Mac saat dicatat: Xcode 27.2 terpasang, tetapi komponen simulator belum ada (`xcrun simctl` gagal: CoreSimulator tidak ditemukan) dan lisensi Xcode belum disetujui. User perlu menjalankan `sudo xcodebuild -license accept`, `sudo xcodebuild -runFirstLaunch`, dan `xcodebuild -downloadPlatform iOS` sebelum sesi 8. Di awal sesi 8, cek dulu dengan `xcrun simctl list devices available`.

## Usulan untuk template

- README: masukkan repo GitHub (dan `gh` atau cara push) ke daftar alat sesi 1, karena syarat selesai sesi 1 adalah test lulus di Actions.
- CLAUDE.md "jalankan app" langkah 4: selain `JWT_SECRET`, password database di `.env` juga perlu diisi acak.
- Rencana Sesi: sebutkan bahwa versi `latest` di npm bisa berupa rc atau belum didukung alat lain, jadi cek dist-tag dan kecocokan versi sebelum memasang.
- Rencana Sesi: kalau satu alur dibagi ke dua sesi (verifikasi email di sesi 2, tokennya di sesi 3), tulis jawaban sementara di sesi pertama supaya tidak perlu ditebak.
- Testing: sebutkan cara mematikan throttler di test integration (endpoint auth hanya 5 request per menit, sedangkan test butuh lebih banyak).
- Testing: sediakan cara mengetes guard endpoint yang perlu token sebelum endpoint itu ada (misalnya controller khusus test), kalau auth dan endpoint yang dilindungi dikerjakan di sesi berbeda.
- Rencana Sesi atau Testing: workspace yang memakai `packages/shared` harus mencantumkannya di dependencies; kalau tidak, build lokal lulus (symlink dari install penuh) tetapi build Docker dengan `npm ci -w` gagal.
- Rencana Sesi: sesi akun web dan mobile butuh halaman tujuan sesudah masuk; sebutkan bahwa halaman daftar tugas dibuat sebagai kerangka (cek sesi dan Logout) dan isinya di sesi berikutnya.
- Testing: E2E yang mendaftar akun lewat UI terkena batas register 5 per menit; sebutkan agar E2E memakai satu akun per kali jalan (atau batas dimatikan di lingkungan E2E).
- Realtime: WebSocket tidak dibatasi CORS; kalau koneksi web memakai cookie, server harus mengecek header `Origin`. Sebutkan ini di tab Realtime atau Keamanan.
- Testing: sebutkan cara mengetes realtime di komponen web (socket tiruan) dan di E2E (dua tab dalam satu context browser), supaya syarat "dua tab sinkron" bisa dites otomatis.
