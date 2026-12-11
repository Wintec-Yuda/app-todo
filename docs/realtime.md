# Realtime

Socket.IO hanya memberi kabar; data tetap diambil lewat REST.

- Token dicek saat koneksi dibuka: web lewat cookie (`withCredentials: true`), mobile lewat `auth.token`.
- Server memasukkan client ke room `user:<id>`.
- Server mengirim `task:created`, `task:updated`, atau `task:deleted` setelah data tersimpan.
- Client mengambil ulang `GET /tasks` saat menerima event dan saat tersambung kembali.
- Kalau koneksi ditolak karena access token habis, client melakukan refresh lalu menyambung lagi.
- Isi tiap event cukup `{ taskId }`, supaya layar Detail tahu tugas mana yang berubah atau dihapus.
- Kalau tugas yang sedang diubah berganti di perangkat lain, ketikan user tidak ditimpa; simpanan terakhir yang dipakai.
- Mobile: saat aplikasi dibuka lagi dari background, sambung ulang dan ambil daftar.
- Saat logout, client memutus koneksi.
- Saat access token habis, server memutus koneksi; client refresh lalu menyambung lagi.

## Rincian

- Socket.IO di server HTTP yang sama dengan REST (alamat `/socket.io`), hanya transport WebSocket. Client tidak mengirim pesan; pesan lebih dari 1 KB ditolak.
- Mobile mengirim access token di `auth.token`. Web memakai cookie `access_token`, yang hanya diterima kalau header `Origin` sama dengan `WEB_ORIGIN` (WebSocket tidak dibatasi CORS).
- Koneksi yang ditolak menerima `connect_error` dengan pesan `UNAUTHORIZED`. Saat access token habis, server memutus koneksi dengan alasan `io server disconnect`. Untuk keduanya client refresh lalu menyambung lagi. Kalau refresh dijawab 401, user dibawa ke Login. Kalau server tidak bisa dihubungi, atau koneksi tetap ditolak sesudah refresh, client menunggu 5 detik sebelum mencoba lagi.
- Event dikirim hanya kalau perubahan berhasil disimpan, ke semua koneksi milik user itu (termasuk perangkat yang membuat perubahan).
- Client mengambil ulang daftar setiap kali tersambung, juga yang pertama, supaya perubahan sebelum tersambung tidak terlewat. Event yang datang selama daftar diambil digabung menjadi satu pengambilan lagi.
- Tugas yang sedang dicentang atau dihapus di perangkat ini dan belum dijawab API memakai versi lokal saat daftar diambil ulang.
- Mobile: satu koneksi untuk semua layar tugas (Daftar, Detail, Tambah, Ubah), karena layar-layar itu bertumpuk di stack. Saat aplikasi masuk background koneksi diputus; saat dibuka lagi, koneksi baru dibuka dan daftar diambil ulang begitu tersambung. Token dibaca ulang setiap kali menyambung.
- Logout hanya memutus koneksi di perangkat itu. Koneksi di perangkat lain (juga setelah reset password) tetap jalan sampai access token-nya habis, paling lama 15 menit, lalu refresh-nya ditolak.

**Catatan untuk app lain:** susunan ini untuk satu server API. Kalau server API lebih dari satu, tambahkan Redis adapter untuk Socket.IO.
