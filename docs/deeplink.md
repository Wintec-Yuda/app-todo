# Deeplink

Link `apptodo://tasks/<id>` membuka detail tugas di aplikasi Android.

Fitur ini dikerjakan di **Rilis 2**. Nama paket Android `com.yuda.apptodo` sudah dipakai sejak sesi mobile pertama (Rilis 1), dan tidak diganti.

## Perilaku

| Kondisi | Hasil |
| --- | --- |
| Android, aplikasi terpasang | Aplikasi membuka detail tugas |
| Link web localhost:3001/tasks/\<id> di Mac | Web membuka detail tugas |
| Belum login | Login dulu, lalu kembali ke tugas itu |
| Tugas milik user lain atau sudah dihapus | "Tugas tidak ditemukan" |
| Tombol kembali setelah dibuka dari link | Menuju Daftar tugas, bukan keluar aplikasi |

## Cara kerja

| Bagian | Yang disiapkan |
| --- | --- |
| Mobile | Expo Router; skema `apptodo://` lewat intent filter |
| iOS | Hanya skema `apptodo://` di simulator |

Deeplink dites dengan development build, bukan Expo Go, memakai `npx uri-scheme open apptodo://tasks/<id> --android`.

- Setelah login, user hanya boleh diarahkan kembali ke alamat di dalam aplikasi sendiri (`/tasks/...`), tidak pernah ke situs lain.
- Tombol Salin link menyalin apptodo://tasks/\<id>. Aplikasi chat bisa saja tidak membuatnya bisa diketuk; ini batas versi lokal.
