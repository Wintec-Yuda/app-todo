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

**Catatan untuk app lain:** susunan ini untuk satu server API. Kalau server API lebih dari satu, tambahkan Redis adapter untuk Socket.IO.
