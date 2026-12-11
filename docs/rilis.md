# Rilis

Semua jalan di Mac, tanpa layanan berbayar. Hasilnya ditunjukkan lewat README di GitHub dan video demo.

## Tujuan rilis

| Bagian | Cara |
| --- | --- |
| API, web, database | Docker Compose di Mac |
| Android | Rilis 1: Expo Go; Rilis 2: development build (`npx expo run:android`) |
| iOS | Video dari simulator Xcode |
| Portfolio | Repo GitHub publik dengan README |
| Demo | Video web dan HP berdampingan, memperlihatkan realtime |

## Sebelum rilis

### Rilis 1

- [ ] Semua test lulus.
- [ ] `.env` tidak ada di repo maupun riwayat commit; `.env.example` lengkap tanpa nilai rahasia.
- [ ] Dari clone baru, isi `.env`, lalu `docker compose up --build` langsung jalan.
- [ ] `npm audit` sudah dijalankan dan hasilnya ditangani.

### Rilis 2

- [ ] Semua yang di Rilis 1 dicek lagi.
- [ ] `http://localhost:3001` dan sidik jari SHA-1 kunci development build terdaftar di Google Cloud Console.

## Selesai kalau

### Rilis 1

- [ ] Register, login, dan tambah tugas berhasil di web.
- [ ] Perubahan di web langsung muncul di HP, dan sebaliknya.
- [ ] README berisi screenshot, diagram arsitektur, badge CI, cara menjalankan, dan link video demo.

### Rilis 2

- [ ] Login Google berhasil di web dan HP.
- [ ] Foto yang diunggah tampil di web dan HP.
- [ ] Link `apptodo://tasks/<id>` membuka detail tugas.
- [ ] README dan video demo sudah diperbarui.

## Aturan

- Nomor versi dinaikkan setiap rilis.
- Nama paket Android `com.yuda.apptodo` dipakai sejak sesi mobile pertama dan tidak diganti.
