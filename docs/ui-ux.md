# UI/UX

Tampilan sederhana dan seragam di web dan mobile: sembilan layar, satu warna utama.

Gambar layar Rilis 1: [Mockup Todo List Rilis 1](https://claude.ai/artifact/FSwRzf8oon5Trg9gxogPde).

## Alur

```
Buka aplikasi
  |-- sesi masih ada --> Daftar tugas
  +-- tidak ada sesi --> Login

Login (email; Google di R2) --> Daftar tugas
Register --> Verifikasi kode --> Daftar tugas
Lupa password (email) --> Kode reset --> Password baru --> Login

Daftar tugas --> Detail / Tambah / Ubah
Daftar tugas --> Logout --> Login
```

Kalau login dengan akun yang belum diverifikasi, user diarahkan ke Verifikasi kode.

## Layar

Tanda **R2** berarti baru dibuat di Rilis 2; selebihnya Rilis 1.

| Layar | Isi |
| --- | --- |
| Register | Email, password (bisa ditampilkan), tombol Daftar, link ke Login; R2: tombol Google |
| Login | Email, password (bisa ditampilkan), tombol Masuk, link Lupa password, link ke Register; R2: tombol Google |
| Daftar tugas | Item tugas (checkbox, judul, ubah, hapus), tombol Tambah, menu Pengaturan |
| Tambah / Ubah | Input judul, tombol Simpan, tombol Batal; R2: pilih atau hapus foto |
| Detail tugas | Judul, status, tombol Ubah dan Hapus; dibuka dari daftar; R2: foto, tombol Salin link, dibuka dari deeplink |
| Verifikasi kode | Input 6 angka, tombol Verifikasi, kirim ulang dengan hitung mundur 60 detik, link Ganti email (kembali ke Register) |
| Lupa password | Input email, tombol Kirim kode, link ke Login |
| Kode reset | Input 6 angka, tombol Verifikasi, kirim ulang dengan hitung mundur 60 detik |
| Password baru | Input password baru (bisa ditampilkan), tombol Simpan, lalu ke Login dengan pesan "Password sudah diganti" |

### Isi daftar tugas

- Yang belum selesai di atas, lalu yang selesai; di tiap kelompok, yang terbaru dulu.
- Tugas selesai dicoret dan berwarna abu-abu.
- Ketuk judul untuk membuka Detail tugas.
- Menu Pengaturan berisi Logout; R2 menambah pilihan Tema dan Bahasa.

## Kondisi

| Kondisi | Yang tampil |
| --- | --- |
| Loading | Indikator berputar; tombol dinonaktifkan saat mengirim |
| Kosong | "Belum ada tugas" dan tombol Tambah |
| Input salah | Pesan merah di bawah input |
| Gagal memuat | Pesan error dan tombol Coba lagi |
| Berhasil | Daftar langsung berubah |
| Sesi habis | Kembali ke Login |
| Koneksi putus | Tulisan kecil "Menyambung lagi…"; setelah tersambung, daftar dimuat ulang |
| Tugas yang dibuka dihapus di perangkat lain | Pesan "Tugas sudah dihapus", lalu kembali ke daftar |
| Aksi gagal (simpan, centang, hapus) | Pesan singkat di bawah layar; data kembali seperti semula |

## Validasi form

Berlaku untuk semua form di web dan mobile, dengan React Hook Form dan Zod (mode `onTouched`).

| Kapan | Yang terjadi |
| --- | --- |
| Mengetik pertama kali | Belum ada pesan error |
| Pindah dari input | Pesan error muncul kalau salah |
| Memperbaiki input | Pesan hilang begitu isinya benar |
| Form belum lengkap atau salah | Tombol nonaktif; dicek sambil mengetik |
| Sedang mengirim | Tombol nonaktif dengan loading |
| Ditolak server | Pesan di atas tombol |

- Syarat ditulis di bawah input sejak awal, misalnya "Minimal 8 karakter".
- Validasi di FE hanya untuk kenyamanan; BE tetap memeriksa semuanya.
- Input Tambah di daftar web yang masih kosong tidak dianggap salah saat ditinggalkan (tombol Tambah tetap nonaktif), supaya sesudah menambah tugas tidak muncul pesan merah. Pesan muncul kalau isinya hanya spasi atau lebih dari 100 karakter.

## Gaya

| Bagian | Pilihan |
| --- | --- |
| Kesan | Minimalis dan lembut: banyak ruang kosong, tanpa latar putih menyilaukan atau teks hitam pekat |
| Font | Bawaan sistem |
| Jarak | Kelipatan 4 px, umumnya 8 atau 16 |
| Sudut | Tombol dan input 12 px, kartu 16 px |
| Daftar tugas | Dikelompokkan dalam kartu; Ubah dan Hapus berupa ikon abu-abu |
| Ikon | SVG buatan sendiri, tanpa library ikon; kanvas 24x24, warna mengikuti teks (currentColor). Web: komponen SVG; mobile: react-native-svg. Kecuali logo Google (R2): pakai logo resminya |

### Warna

Terang dipakai sejak Rilis 1; gelap menyusul di R2.

| Warna | Terang | Gelap |
| --- | --- | --- |
| Latar | #F7F8FA | #14161B |
| Kartu dan input | #FFFFFF | #1C1F26 |
| Teks | #1F2937 | #E6E8EC |
| Teks abu-abu | #5B6472 | #9AA1AE |
| Utama | #3B5BDB | #8EA2FF |
| Bahaya | #C93C37 | #F08A85 |
| Garis kartu | #E5E7EC | #2A2E37 |
| Garis input | #8A919E | #6B7280 |
| Tombol nonaktif | #E9EBF0 | #2A2E37 |

## Mode gelap (R2)

Awalnya mengikuti pengaturan perangkat; user bisa memilih Terang, Gelap, atau Ikuti perangkat, dan pilihannya disimpan di perangkat itu.

- Warna dipakai lewat nama (latar, teks, utama, bahaya), bukan kode warna langsung di komponen.
- Web memakai `next-themes`; mobile memakai `useColorScheme` dan `AsyncStorage`.
- Di mode gelap, teks pada tombol utama berwarna gelap #14161B.

## Bahasa (R2)

Bahasa Indonesia dan Inggris; awalnya mengikuti bahasa perangkat (selain keduanya memakai Inggris), bisa diganti manual dan disimpan di perangkat.

- Pilihan bahasa ada di Login, Register, dan menu Pengaturan.
- Semua teks diambil dari file `id.json` dan `en.json` di `packages/shared/src/i18n/` (dipakai web dan mobile), termasuk pesan validasi dan error. Sudah dipakai sejak Rilis 1 dengan bahasa tetap `id`.
- Web memakai `next-intl` tanpa awalan bahasa di URL, supaya link tugas tidak berubah.
- Mobile memakai `i18next`, `react-i18next`, dan `expo-localization`.
- Judul tugas tidak diterjemahkan.

## Komponen

Tombol, input, item tugas, pesan error, dan tampilan kosong.

## Beda platform

- Web: konten di tengah, lebar maksimal 640 px; Tambah / Ubah berupa form di halaman daftar.
- Mobile: Tambah / Ubah berupa layar sendiri; tombol minimal setinggi 44 px.
- Keduanya: hapus tugas meminta konfirmasi.
- Web: layar akun memakai form yang sama dengan mobile, ditaruh di tengah halaman.

## Gambar layar

Gambar ini acuan tampilan. Kalau berbeda dengan teks di atas, ikuti teksnya.

![Mobile: daftar tugas](mockup/mobile-daftar-tugas.png)

![Web: daftar tugas](mockup/web-daftar-tugas.png)

![Mobile: layar akun](mockup/mobile-akun.png)

![Mobile: layar tugas](mockup/mobile-tugas.png)

![Mode gelap, Rilis 2](mockup/mode-gelap-r2.png)
