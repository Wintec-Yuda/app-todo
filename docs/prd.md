# PRD Todo List

Dec 10, 2026 · @yuda

## 1. Kenapa

**Masalah:** tugas sering lupa karena dicatat di banyak tempat.

**Tujuan:** mencatat tugas di web atau HP dengan data yang sama.

## 2. Untuk siapa

Orang yang ingin mencatat tugas pribadi. Hanya ada satu role: user.

## 3. Apa

Satu backend (BE) dipakai oleh web dan mobile.

**Rilis 1** adalah inti dan dikerjakan dulu. **Rilis 2** menyusul setelah Rilis 1 jalan.

### Akun

| Fitur | Rilis | BE (API) | Web | Mobile |
| --- | --- | --- | --- | --- |
| Register | 1 | Buat akun | Form daftar | Layar daftar |
| Verifikasi email | 1 | Kirim dan cek kode | Form kode | Layar kode |
| Login | 1 | Cek akun, beri token | Form login | Layar login |
| Lupa password | 1 | Kirim dan cek kode, ganti password | Form email, kode, password baru | Layar email, kode, password baru |
| Logout | 1 | Cabut refresh token | Tombol logout, hapus cookie | Tombol logout, hapus token |
| Login dengan Google | 2 | Verifikasi token Google | Tombol Google | Tombol Google |

### Tugas

| Fitur | Rilis | BE (API) | Web | Mobile |
| --- | --- | --- | --- | --- |
| Lihat tugas | 1 | Kirim tugas milik user | Halaman daftar | Layar daftar |
| Detail tugas | 1 | Kirim satu tugas | Halaman detail | Layar detail |
| Tambah tugas | 1 | Validasi dan simpan | Form tambah | Layar tambah |
| Ubah tugas | 1 | Perbarui data | Tombol ubah | Layar ubah |
| Tandai selesai | 1 | Perbarui status | Checkbox | Checkbox |
| Hapus tugas | 1 | Hapus data | Tombol hapus | Tombol hapus |
| Sinkron realtime | 1 | Kirim event perubahan | Daftar ikut berubah | Daftar ikut berubah |
| Lampiran foto | 2 | Simpan foto di folder lokal | Pilih file | Pilih dari galeri |
| Link ke tugas | 2 | Pakai endpoint detail | Salin link | Buka dari link |

### Tampilan dan bahasa

| Fitur | Rilis | BE (API) | Web | Mobile |
| --- | --- | --- | --- | --- |
| Mode gelap | 2 | tidak ada | Pilihan tema | Pilihan tema |
| Bahasa Indonesia dan Inggris | 2 | Email sesuai bahasa | Pilihan bahasa | Pilihan bahasa |

Warna tema dan teks terjemahan disiapkan sejak Rilis 1 supaya layar tidak perlu dibongkar lagi di Rilis 2.

### **Aturan**

- Judul tugas wajib diisi, maksimal 100 karakter.
- Satu email hanya untuk satu akun.
- Password 8 sampai 72 karakter.
- User hanya bisa melihat dan mengubah tugasnya sendiri.
- Perubahan tugas tampil realtime di semua perangkat milik user yang sedang online.
- Satu tugas maksimal satu foto (JPG, PNG, atau WebP, 2 MB).
- Link tugas hanya bisa dibuka oleh pemiliknya.
- Akun email harus diverifikasi dengan kode sebelum bisa login.
- Login Google dan email yang sama membuka akun dan data yang sama.
- Login bertahan 7 hari sejak aplikasi terakhir dipakai.

**Tidak dibuat:** kolaborasi tim, notifikasi, berbagi tugas ke user lain, mode offline.

## 4. Kapan selesai

### Rilis 1

- [ ] User bisa register, login, dan logout di web dan mobile.
- [ ] Kode verifikasi sampai di email dan user langsung masuk setelah memasukkannya.
- [ ] Password bisa diganti lewat kode email di web dan mobile.
- [ ] Tambah, ubah, tandai selesai, dan hapus tugas berjalan di keduanya.
- [ ] Tugas yang dibuat di web muncul di mobile tanpa refresh dalam beberapa detik, dan sebaliknya.
- [ ] Judul kosong atau lebih dari 100 karakter ditolak.
- [ ] User tidak bisa membuka tugas milik user lain.

### Rilis 2

- [ ] Login Google berhasil di web dan mobile.
- [ ] Foto yang diunggah tampil di web dan mobile.
- [ ] Link apptodo:// membuka detail tugas di aplikasi Android.
- [ ] Mode gelap bisa dipilih di web dan mobile, dan semua layar tetap terbaca.
- [ ] Aplikasi bisa dipakai dalam bahasa Indonesia dan Inggris, termasuk email kode.
