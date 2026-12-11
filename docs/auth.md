# Auth

Dua cara masuk, email dengan password atau Google, menuju satu akun per email.

## Register dengan email

1. User mengirim email dan password; akun dibuat dengan status belum terverifikasi.
2. API memasukkan tugas kirim email ke antrean.
3. Worker mengirim kode 6 angka.
4. User memasukkan kode; client mengirim email, kode, dan password.
5. Akun terverifikasi, API memberi token, dan user langsung masuk ke daftar tugas.

Register dengan email yang sudah terverifikasi dijawab "email sudah terdaftar". Ini disengaja supaya jelas bagi user, dan dibatasi 5 kali per menit.

## Kode verifikasi

- Berlaku 10 menit, maksimal 5 kali salah, kirim ulang setelah 60 detik.
- Disimpan di Redis dalam bentuk hash.
- Password saat verifikasi harus sama dengan saat register terakhir.
- Register ulang pada akun yang belum terverifikasi mengganti password dan kode. Kalau kode terakhir dibuat kurang dari 60 detik lalu, password tetap diganti, tetapi kode lama tetap berlaku dan tidak ada email baru.
- Verifikasi dengan password yang berbeda dijawab `INVALID_CREDENTIALS` dan tidak dihitung sebagai kode salah.
- Setelah 5 kali salah, kode hangus dan user harus meminta kode baru.
- Kode verifikasi dan kode reset disimpan terpisah; yang satu tidak bisa dipakai untuk yang lain.
- Login dengan akun belum terverifikasi: kalau password benar, API mengirim kode baru (tetap dengan jeda 60 detik) dan menjawab `EMAIL_NOT_VERIFIED`. Kalau password salah, jawabannya sama seperti login salah biasa.

## Password

8 sampai 72 karakter: huruf latin, angka, dan simbol keyboard biasa, tanpa emoji atau huruf non-latin. Batas 72 karena bcrypt hanya membaca 72 byte pertama. Spasi termasuk simbol keyboard. Hash memakai `bcryptjs` (bcrypt versi JavaScript, tanpa install script native).

## Worker

Worker adalah proses terpisah dari kode NestJS yang sama, memakai BullMQ dan Redis. API tidak menunggu email terkirim. Pengiriman yang gagal dicoba ulang 3 kali.

Bahasa email mengikuti header `Accept-Language` yang dikirim client (`id` atau `en`).

| Lingkungan | Pengirim email |
| --- | --- |
| Lokal | Mailpit di Docker; email dilihat di `http://localhost:8025` |

## Login Google (Rilis 2)

Web dan mobile mendapat ID token dari Google, lalu API memverifikasinya dan memberi token aplikasi seperti login biasa. Akun Google dikenali dari `google_id`.

| Kondisi email | Hasil |
| --- | --- |
| Belum terdaftar | Akun baru, langsung terverifikasi |
| Terdaftar dan terverifikasi | Google dihubungkan ke akun itu |
| Terdaftar, belum terverifikasi | Google dihubungkan, akun jadi terverifikasi, password lama dihapus |

Penggabungan otomatis hanya untuk email yang sudah diverifikasi Google dan beralamat `@gmail.com` atau domain Google Workspace. Selain itu, user masuk dengan password.

Mobile memakai `@react-native-google-signin/google-signin` dengan development build, bukan Expo Go.

## Access token dan refresh token

| Token | Umur | Gunanya | Disimpan di |
| --- | --- | --- | --- |
| Access token (JWT) | 15 menit | Dikirim di setiap request | Web: cookie httpOnly; mobile: `expo-secure-store` |
| Refresh token (teks acak) | 7 hari | Meminta access token baru | Sama; di database hanya hash-nya |

- Saat API menjawab 401, client memanggil `/auth/refresh` sekali, lalu mengulang request.
- Setiap refresh memberi refresh token baru berumur 7 hari, jadi user yang aktif tidak perlu login ulang.
- Refresh token lama yang dipakai lagi mencabut seluruh sesi itu; ada toleransi 10 detik untuk request bersamaan. Dalam 10 detik itu token lama masih ditukar dengan token baru, asalkan sesinya belum dicabut (misalnya oleh logout).
- Logout mencabut refresh token.

## Lupa password

1. User memasukkan email; API selalu menjawab sama, terdaftar atau tidak.
2. Worker mengirim kode 6 angka dengan aturan yang sama seperti kode verifikasi. Kirim ulang di layar Kode reset memanggil /auth/forgot-password lagi (jeda 60 detik); /auth/resend-code hanya untuk verifikasi email.
3. User memasukkan kode; kalau benar, API memberi `resetToken` yang berlaku 10 menit dan sekali pakai.
4. User membuat password baru.
5. Password diganti, email dianggap terverifikasi, semua refresh token dicabut, lalu user login.

Akun yang dibuat lewat Google juga bisa membuat password dengan cara ini (Rilis 2).
