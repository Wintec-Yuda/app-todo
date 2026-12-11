# Progress

Sesi berikutnya: **10**

## Rilis 1

- [x] 1. Setup repo, Docker, Prisma, GitHub Actions, keamanan dasar, /health
- [x] 2. BE: register, verifikasi email, Redis, worker
- [x] 3. BE: login, token, refresh token, logout, lupa password
- [x] 4. BE: CRUD tugas
- [x] 5. Web: akun
- [x] 6. Web: tugas
- [x] 7. Realtime di BE dan web
- [x] 8. Mobile: akun
- [x] 9. Mobile: tugas dan realtime
- [ ] Cek user di HP Android (Expo Go) setelah sesi 9: akun dan tugas
- [ ] 10. Rilis 1 (bagian AI selesai; menunggu video demo, cek di HP, dan keputusan Maestro, lihat catatan sesi 10)

## Rilis 2

- [ ] 11. Login Google
- [ ] 12. Foto
- [ ] 13. Deeplink
- [ ] 14. Mode gelap dan dua bahasa
- [ ] 15. Rilis 2
- [ ] Cek akhir user di HP Android setelah semua sesi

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
- Cek mobile sesi 8 memakai iPhone Simulator dari Xcode (sudah dipasang dan dipakai di sesi 8).

Sesudah sesi 8 (2026-12-11, pesan user): keputusan diubah. Simulator tidak dipakai lagi karena terlalu lambat. User sendiri mengecek mobile di HP Android dengan Expo Go, sekali setelah sesi 9 dan sekali setelah semua sesi selesai. Di sesi mobile, AI mengandalkan test mobile; hasil cek user dicatat di sini dan dibetulkan di sesi berikutnya. Sudah dicatat di `docs/rencana-sesi.md` dan README.

Sesi 8 (2026-12-11):
- App: `apps/mobile` (workspace `@app-todo/mobile`), Expo SDK 58 (`latest`; 59 masih `next`), React Native 0.88, Expo Router. Route di `src/app/` hanya membungkus layar di `src/screens/` (sama seperti web). Grup `(auth)` punya Stack sendiri dan `AuthFlowProvider`; `router.replace('/tasks')` dari layar akun mengganti seluruh grup, dan Keluar memakai `router.replace('/login')`.
- Layar: Login, Register, Verifikasi kode, Lupa password, Kode reset, Password baru, layar pembuka (`screens/start.tsx`: ada token -> `/tasks`, tidak ada -> `/login`), dan kerangka Daftar tugas (`screens/tasks.tsx`: cek sesi lewat `api.listTasks()`, judul, Gagal memuat + Coba lagi, menu Pengaturan > Keluar). Sesi 9 mengisi daftar di `TasksScreen` memakai `state.tasks`.
- Navigasi akun: "Ganti email" dan "Masuk"/"Kembali ke Masuk" memakai `router.dismissTo` (kembali ke layar di bawahnya, atau menggantinya kalau belum ada). Password baru kembali ke Login dengan `dismissTo`; Login yang masih terbuka membaca `flow.passwordChanged` lewat effect, jadi pesannya tetap tampil.
- Klien API: `src/lib/api.ts`. Semua request `X-Client: mobile`; token dari login dan verify-email disimpan di `expo-secure-store` (`lib/token-store.ts`, `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, salinan di memori). 401 -> satu refresh bersama (refresh token di body) -> ulang; refresh 401 -> token dihapus dan `SessionExpiredError`; refresh gagal jaringan -> `ApiError NETWORK` tanpa menghapus token. Logout selalu menghapus token di perangkat. Batas waktu request 15 detik. Sesi 9 tinggal menambah endpoint tugas ke `api`, dan socket bisa memakai `loadTokens()`/`refreshSession()`.
- Alamat API: `EXPO_PUBLIC_API_URL` dari `apps/mobile/.env.local` (Expo tidak membaca `.env` root); kosong = `http://localhost:3000` untuk iPhone Simulator; HP Android butuh IP Mac. `.env.example`, README, dan docs/devops.md sudah diperbarui.
- Teks: `i18next` + `react-i18next` dengan `messages` dari `packages/shared`, bahasa tetap `id`. Interpolasi diatur `{nama}` (kurung tunggal) supaya teks sama dengan next-intl di web. `expo-localization` belum dipasang (sesi 14). Warna dari `colors.light` lewat `src/theme.ts`; ikon SVG sendiri dengan react-native-svg (`components/icons.tsx`).
- React: React Native 0.88 mewajibkan `react` tepat 19.3.0, sedangkan web memakai 19.3.1. Web diturunkan ke 19.3.0 (react dan react-dom ditulis tanpa ^) dan root `overrides` mengunci `react`/`react-dom` 19.3.0, supaya hanya ada satu React di `node_modules`. Naikkan bersama kalau Expo SDK berikutnya memakai React baru.
- Test: jest-expo (`preset: jest-expo/ios`) + React Native Testing Library 14 (`render` dan `userEvent` async). `src/test/setup.tsx` meniru `expo-router` (`router` di `src/test/router.ts`, `Redirect` menjadi teks dengan testID `redirect`), `expo-secure-store` (Map `secureStore`), dan safe-area. `renderScreen(ui, flow)` dan `flowSpy` di `src/test/render.tsx`. 55 test (API klien, i18n, semua layar akun, pembuka, kerangka tugas). Actions sekarang juga menjalankan test mobile. Total API 142, web 102, mobile 55, shared 12.
- Paket baru (mobile): expo, expo-router, expo-secure-store, expo-status-bar, expo-constants, expo-linking, react-native-screens, react-native-safe-area-context, react-native-svg, i18next 27, react-i18next 18, jest 30, jest-expo, @testing-library/react-native 14. Tidak ada install script yang perlu diizinkan.
- `npm audit`: turunan jest (glob, minimatch), `@expo/fingerprint` (minimatch), dan react-native-svg (css-what lewat css-select) punya celah sedang. `overrides` menambah `css-what` ^8.1.0 dan `glob` ^14.0.9 (minimatch ^11.0.12 sudah ada); `npm audit` bersih, test, build, dan bundle iOS (`npx expo export --platform ios`) tetap jalan. Catatan: menghapus entri lockfile tanpa menghapus foldernya membuat npm membuang paket itu sama sekali (audit "bersih" palsu); yang berhasil adalah `npm update <paket>`. Hapus override kalau paket asalnya sudah memperbaiki.
- Docker: Dockerfile api dan web menyalin `apps/mobile/package.json`, dan `.dockerignore` hanya membawa file itu dari `apps/mobile`, karena `npm ci -w` butuh semua workspace di lockfile. Kedua image di-build ulang dan jalan.
- Cek di iPhone Simulator (iPhone 18 Pro, iOS 27.2, Expo Go, API dari `docker compose`): Daftar akun baru -> kode dari Mailpit -> Verifikasi -> langsung ke Tugas saya; Pengaturan > Keluar -> Login; Lupa password -> kode reset dari Mailpit -> Password baru -> Login menampilkan "Password sudah diganti" -> masuk dengan password baru berhasil. Lewat API: password lama 401, password baru 200. Validasi form (error setelah blur, tombol mati sampai isian benar) dan papan angka di kolom kode sesuai mockup.
- Catatan simulator: boot pertama sangat lambat, `expo start --ios` gagal karena `simctl openurl` timeout; jalan dengan membuka Expo Go dulu (`xcrun simctl launch <udid> host.exp.Exponent`) lalu `xcrun simctl openurl <udid> exp://127.0.0.1:8081`. Ketikan di simulator kadang tertunda atau hilang, jadi cek isi kolom sebelum menekan tombol. Tombol gear Expo Go menutupi menu kanan atas; geser dulu (hanya ada di development).

Sesi 9 (2026-12-11):
- Route tugas: `src/app/tasks/` dengan `_layout.tsx` (Stack + `TasksProvider` + pesan singkat), `index` (Daftar), `new` (Tambah), `[id]/index` (Detail), `[id]/edit` (Ubah). Isi layar di `screens/tasks.tsx`, `task-form.tsx` (`NewTaskScreen`, `EditTaskScreen`), `task-detail.tsx`.
- `lib/tasks-store.tsx` (`TasksProvider`, `useTasks`, `useTask(id)`): satu daftar dan satu koneksi realtime untuk semua layar tugas. Detail dan Ubah membaca tugas dari daftar itu (tidak memanggil `GET /tasks/:id`); kalau tugas hilang dari daftar, `gone` -> "Tugas sudah dihapus" lalu `router.dismissTo('/tasks')` setelah 1,5 detik (`use-gone-redirect.ts`). Sesi 13 (deeplink) perlu menambah `api.getTask` untuk Detail yang dibuka langsung tanpa daftar.
- Perilaku sama dengan web: centang dan hapus langsung mengubah daftar lalu dikembalikan kalau gagal (`pending` dipertahankan saat sinkron), tambah dan ubah menunggu API. Hapus dari Detail langsung kembali ke daftar; kalau gagal, tugas muncul lagi dengan pesan. Pesan singkat dipasang di layout, jadi tetap terlihat walau layar berpindah. Form Ubah diisi sekali saat dibuka, jadi perubahan dari perangkat lain tidak menimpa ketikan.
- Realtime: `lib/realtime.ts` sama dengan web, tetapi `auth` berupa fungsi yang membaca access token terbaru setiap kali menyambung (tidak perlu mengubah `socket.auth` sesudah refresh). `useRealtime` memutus koneksi saat AppState `background` dan membuka koneksi baru saat `active` (lalu daftar diambil ulang); `inactive` tidak memutus. Dicatat di docs/realtime.md.
- Komponen: `Button` punya varian `plain`, `danger`, `danger-outline` dan prop `icon`. `components/task-parts.tsx`: `TaskCheckbox` (area ketuk 44 px), `StatusBadge`, `ReconnectingNotice`, `ConfirmDeleteSheet` (dari bawah layar), `Toast`, `TasksToast`. Ikon baru: pensil, tempat sampah, plus, panah kiri.
- Test: `test/socket.ts` (`FakeSocket`, socket.io-client di-mock di `setup.tsx` untuk semua test) dan `renderTasks(ui)` di `test/render.tsx`. Test baru: realtime (11, termasuk background/active), daftar (17), Tambah/Ubah (12), Detail (8), klien API tugas (3). Total mobile 102, API 142, web 102, shared 12.
- Paket baru: `socket.io-client` 4.8.4 di mobile (tanpa install script); `npm audit` bersih. Bundle Android (`npx expo export --platform android`) jalan, jadi socket.io-client terbaca Metro. Image api dan web di-build ulang.
- Dicek langsung ke API di Docker dengan skrip Node (bukan HP): token mobile lewat `auth.token` dan cookie web tersambung bersamaan; tugas dari web sampai ke mobile sebagai `task:created` dan ada di `GET /tasks` mobile; centang dan hapus dari mobile sampai ke web; token salah ditolak `UNAUTHORIZED`.
- Code review (plugin Engineering): satu perbaikan, Batal saat Simpan masih berjalan membuat `router.back()` dipanggil dua kali; sekarang hanya kalau layar masih terbuka (ada test).
- Belum: Maestro (E2E mobile, docs/testing.md) belum dipasang; dijalankan manual sebelum rilis, jadi masuk sesi 10. Tampilan di HP belum dicek; menunggu cek user di HP Android (baris di atas).

Sesi 10 (2026-12-11):
- Daftar cek Rilis 1 yang sudah terpenuhi: typecheck, test (API 142, web 102, mobile 102, shared 12), dan build lulus; `npm audit` 0 celah; `.env` tidak pernah masuk riwayat commit (hanya `.env.example`, tanpa nilai rahasia; semua variabel yang dibaca API ada di sana); clone baru dari GitHub + `.env` dari `.env.example` + `docker compose up --build` langsung jalan (diuji dengan nama proyek `app-todo-fresh` supaya volume database kosong, lalu dihapus).
- E2E Playwright lulus terhadap stack dari clone baru (daftar, masuk, tambah, selesai, ubah, hapus, dua tab sinkron).
- Sinkron web dan mobile dicek di tingkat API dengan skrip Node: tugas dari web (cookie) sampai ke klien mobile (`auth.token`) sebagai `task:created`; centang dan hapus dari mobile sampai ke web. Bundle Android (`npx expo export --platform android`) jalan, dan API terbuka lewat IP LAN Mac.
- README: badge CI, bagian Demo (tiga screenshot web di `docs/images/`), diagram arsitektur (Mermaid), versi 1.0.0. Link video masih "menyusul".
- Versi dinaikkan ke 1.0.0 di semua `package.json` (root juga). `app.json` sekarang punya `android.package: com.yuda.apptodo` (aturan di tab Rilis; sebelumnya belum ada, Expo Go tidak membutuhkannya).
- Belum (butuh user): (1) cek di HP Android dengan Expo Go, termasuk sinkron web <-> HP; (2) rekam video demo web dan HP berdampingan, lalu link-nya dimasukkan ke README; (3) Maestro (E2E mobile, docs/testing.md) belum dipasang dan tidak bisa dijalankan tanpa perangkat (simulator tidak dipakai, `adb` tidak ada). Sesudah ketiganya, centang sesi 10 dan beri tag `v1.0.0`.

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
- Rencana Sesi atau DevOps: Expo di monorepo npm butuh `react` yang sama persis dengan yang diminta React Native; samakan versi React di web (dan kunci lewat `overrides`) sebelum memasang Expo, supaya tidak ada dua React.
- DevOps: Expo hanya membaca `.env` di folder app mobile, bukan `.env` root; tulis variabel `EXPO_PUBLIC_*` di sana (atau beri nilai bawaan untuk simulator).
- DevOps: `.dockerignore` yang membuang seluruh folder workspace lain membuat `npm ci -w` di Docker gagal; bawa `package.json` setiap workspace.
- Testing: sebutkan bahwa cek mobile di iPhone Simulator butuh Xcode, persetujuan lisensi, first launch, dan unduhan runtime iOS (beberapa GB), supaya disiapkan sebelum sesi mobile pertama.
- Realtime atau Rencana Sesi: di mobile, layar Detail dan Ubah bertumpuk di atas Daftar; sebutkan satu koneksi dan satu daftar bersama untuk semua layar tugas (provider di layout), supaya tidak ada beberapa socket sekaligus.
- Rilis: tab Testing mewajibkan Maestro sebelum rilis, padahal cek mobile bisa diputuskan tanpa simulator atau emulator; sebutkan di Rencana Sesi perangkat apa yang dipakai Maestro (dan pemasangannya) sebelum sesi rilis.
- Rilis: aturan nama paket Android perlu masuk syarat sesi mobile pertama (`android.package` di `app.json`), karena Expo Go berjalan tanpanya dan kekurangan ini baru terlihat saat rilis.
