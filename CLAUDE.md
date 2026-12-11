# App Todo

Todo list untuk web dan mobile dengan satu backend. Semua keputusan ada di `docs/`.

## Wajib sebelum coding

- Model minimal **Opus**. Sonnet dan Haiku tidak dipakai untuk coding.
- Plugin **Design**, **Security Guidance**, dan **Engineering** terpasang.

Di awal setiap sesi coding, cek kedua hal ini. Kalau ada yang kurang atau tidak bisa dipastikan, berhenti, sebutkan apa yang kurang, dan jangan menulis kode sampai user membereskannya.

## Awal setiap sesi

1. Baca `PROGRESS.md`.
2. Buka `docs/rencana-sesi.md`, cari sesi yang diminta.
3. Baca hanya dokumen di kolom Baca sesi itu.

Nama di kolom Baca sama dengan nama file di `docs/` (huruf kecil; UI/UX = `ui-ux.md`; mockup = `docs/mockup/`).

## Aturan

- Kerjakan satu sesi saja. Jangan mengerjakan target sesi lain.
- Jangan menambah fitur yang tidak ada di `docs/prd.md`.
- Fitur bertanda Rilis 2 (R2) tidak dibuat sebelum sesi 11.
- Kalau dokumen kurang jelas atau saling bertentangan, tanya dulu.
- Kalau keputusan berubah, perbarui dokumen di `docs/` pada sesi yang sama.

## Menjalankan app

Kalau user bilang "jalankan app":

1. Kalau kode belum ada, bilang bahwa sesi 1 harus dikerjakan dulu, lalu berhenti.
2. Cek alat di `README.md` (`git --version`, `node -v`, `docker info`).
3. Kalau ada yang kurang, sebutkan apa yang akan dipasang dan caranya. Pasang hanya setelah user mengizinkan. Langkah yang butuh password, persetujuan lisensi, atau klik di layar dikerjakan user.
4. Kalau `.env` belum ada, buat dari `.env.example` dan isi `JWT_SECRET` serta `POSTGRES_PASSWORD` (juga di `DATABASE_URL`) dengan nilai acak. Jangan menimpa `.env` yang sudah ada, dan jangan menampilkan isinya.
5. Jalankan sesuai `README.md`, lalu pastikan `/health` menjawab dan web terbuka.
6. Laporkan alamat yang bisa dibuka. Kalau gagal, sebutkan errornya; mengubah kode mengikuti aturan "Wajib sebelum coding".

Di sesi 1, coba semua perintah di `README.md` dan betulkan yang salah. Kalau alat atau perintah berubah, perbarui `README.md` di sesi itu juga.

## Usulan untuk template

Kalau saat bekerja ketemu dokumen yang salah, kurang, atau aturan yang tidak cocok, dan itu bisa terjadi juga di app lain, perbaiki di app ini lalu catat satu baris di `PROGRESS.md` bagian "Usulan untuk template". Hal yang khusus app ini tidak dicatat. Jangan mengubah folder `template-app` dari sesi app.

## Akhir setiap sesi

Test lulus, `PROGRESS.md` diperbarui, lalu commit.
