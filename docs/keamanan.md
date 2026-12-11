# Keamanan

Standar ini berlaku untuk semua endpoint, dan dipasang sejak sesi 1.

Semua aturan di PRD wajib dicek di BE, bukan hanya di web atau mobile.

| Risiko | Penanganan |
| --- | --- |
| Input sembarangan | DTO + `class-validator`; `ValidationPipe` dengan `whitelist` dan `forbidNonWhitelisted` |
| Coba password berkali-kali | `@nestjs/throttler`: login, register, lupa password, kirim ulang kode, dan verifikasi kode 5 kali per menit; lainnya 100 kali per menit |
| SQL injection | Query Prisma biasa; tidak memakai `$queryRawUnsafe` |
| Akses data orang lain | Setiap query tugas disaring dengan `userId` dari token |
| Password bocor | Hash bcrypt; tidak pernah dikirim di response atau ditulis di log |
| Token dicuri | Access token 15 menit; refresh token 7 hari, diganti setiap dipakai; web memakai cookie httpOnly, mobile memakai `expo-secure-store` |
| Request palsu dari situs lain | Cookie `SameSite=Lax`; CORS hanya untuk alamat web, dengan `credentials` |
| Header tidak aman | `helmet` |
| Secret bocor | Disimpan di `.env`, tidak di-commit; sediakan `.env.example` |
| Upload file berbahaya | Periksa isi file, bukan hanya ekstensi; maksimal 2 MB; nama file dibuat server |
| Foto dibuka orang lain | Nama file acak; URL hanya diberikan kepada pemilik tugas |
| Kode verifikasi ditebak | Maksimal 5 kali salah, berlaku 10 menit, disimpan sebagai hash |
| Token Google palsu | API memverifikasi tanda tangan, audience, dan masa berlaku dengan google-auth-library |
| Database dan Redis dibuka orang luar | Port database, Redis, dan Mailpit hanya diikat ke 127.0.0.1 |
| Kode atau token tertinggal | Pekerjaan email yang selesai atau gagal total dihapus dari antrean; kode dan token tidak ditulis di log |
| Request terlalu besar | Body JSON maksimal 100 KB; upload foto maksimal 2 MB |
| Library bermasalah | Jalankan npm audit sebelum tiap rilis |

Web dibuka lewat `localhost`, bukan IP, supaya cookie terkirim ke API; di `http` lokal cookie tidak diberi atribut Secure. HP mengakses API tanpa HTTPS, jadi jalankan hanya di WiFi sendiri.
