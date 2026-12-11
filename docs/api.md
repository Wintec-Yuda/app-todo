# API

REST API yang dipakai web dan mobile.

Semua endpoint REST diawali `/v1`, misalnya `/v1/auth/login`. Perubahan yang merusak aplikasi lama dibuat di `/v2`, karena aplikasi lama di HP bisa masih dipakai. Pengecualian: GET /health untuk cek kesehatan server, tanpa awalan.

## Endpoint

| Method | Endpoint | Body | Perlu token |
| --- | --- | --- | --- |
| POST | /auth/register | email, password | Tidak |
| POST | /auth/login | email, password | Tidak |
| POST | /auth/logout | tidak ada | Tidak |
| GET | /tasks | tidak ada | Ya |
| POST | /tasks | title | Ya |
| PATCH | /tasks/:id | title, done | Ya |
| DELETE | /tasks/:id | tidak ada | Ya |
| GET | /tasks/:id | tidak ada | Ya |
| PUT | /tasks/:id/photo (Rilis 2) | photo (multipart) | Ya |
| DELETE | /tasks/:id/photo (Rilis 2) | tidak ada | Ya |
| POST | /auth/verify-email | email, code, password | Tidak |
| POST | /auth/resend-code | email | Tidak |
| POST | /auth/google (Rilis 2) | idToken | Tidak |
| POST | /auth/refresh | mobile: refreshToken | Refresh token |
| POST | /auth/forgot-password | email | Tidak |
| POST | /auth/verify-reset-code | email, code | Tidak |
| POST | /auth/reset-password | resetToken, newPassword | Tidak |

Login web menyimpan token di cookie httpOnly. Mobile mengirim header `X-Client: mobile` dan menerima kedua token di body. Logout mencabut refresh token (mobile mengirimnya di body) dan menghapus cookie web.

Rincian token:

- Web: cookie `access_token` (path `/`, 15 menit) dan `refresh_token` (path `/v1/auth`, 7 hari), keduanya httpOnly dan `SameSite=Lax`. Atribut Secure hanya dipasang kalau `WEB_ORIGIN` memakai https.
- Mobile: access token dikirim di header `Authorization: Bearer <accessToken>`; refresh token dikirim di body `/auth/refresh` dan `/auth/logout`.
- Web hanya membaca refresh token dari cookie, mobile hanya dari body.
- Refresh yang gagal di web juga menghapus kedua cookie.
- Logout selalu menjawab 204, juga tanpa token atau dengan token yang sudah tidak berlaku. Logout mencabut sesi perangkat itu saja.

## Aturan input

- `title`: spasi di ujung dibuang, lalu wajib 1 sampai 100 karakter.
- `PATCH /tasks/:id`: boleh mengirim `title` saja, `done` saja, atau keduanya; minimal salah satu. Body tanpa keduanya dijawab 400 `VALIDATION_ERROR`. `done` harus boolean, dan `null` ditolak untuk kedua field.
- `POST /tasks` hanya menerima `title`; tugas baru selalu `done: false`.
- `:id` yang bukan uuid dijawab sama seperti tugas yang tidak ada: 404 `TASK_NOT_FOUND`.
- `email`: spasi di ujung dibuang dan dijadikan huruf kecil.
- `password`: 8 sampai 72 karakter (rinciannya di tab Auth).
- Tanpa pagination, karena daftar tugas pribadi kecil. App lain dengan data banyak perlu menambahkannya.

## Response sukses

| Endpoint | Status | Isi |
| --- | --- | --- |
| POST /auth/register | 201 | `{ id, email }` |
| POST /auth/login (web) | 200 | `{ user: { id, email } }` dan cookie |
| POST /auth/login (mobile) | 200 | `{ accessToken, refreshToken, user: { id, email } }` |
| POST /auth/logout | 204 | kosong |
| GET /tasks | 200 | daftar tugas: belum selesai di atas, lalu yang terbaru |
| POST /tasks | 201 | satu tugas |
| PATCH /tasks/:id | 200 | satu tugas |
| DELETE /tasks/:id | 204 | kosong |
| GET /tasks/:id | 200 | satu tugas |
| PUT /tasks/:id/photo | 200 | satu tugas |
| DELETE /tasks/:id/photo | 200 | satu tugas |
| POST /auth/verify-email | 200 | sama seperti login, web atau mobile |
| POST /auth/resend-code | 204 | kosong, juga untuk email yang tidak terdaftar |
| POST /auth/google | 200 | sama seperti login, web atau mobile |
| POST /auth/refresh | 200 | mobile: `{ accessToken, refreshToken }`; web: cookie baru dan body `{}` |
| POST /auth/forgot-password | 204 | kosong |
| POST /auth/verify-reset-code | 200 | { resetToken } |
| POST /auth/reset-password | 204 | kosong |

Bentuk satu tugas (tanggal dalam format ISO 8601):

```json
{
  "id": "uuid",
  "title": "Belajar PRD",
  "done": false,
  "photoUrl": null,
  "createdAt": "2026-12-11T05:00:00.000Z",
  "updatedAt": "2026-12-11T05:00:00.000Z"
}
```

`photoUrl` selalu `null` di Rilis 1; foto dibuat di Rilis 2.

## Format error

Semua error memakai bentuk bawaan NestJS ditambah code, yang diterjemahkan oleh client. `message` berupa teks, atau daftar teks untuk error validasi.

```json
{ "statusCode": 409, "code": "EMAIL_TAKEN", "message": "Email already registered", "error": "Conflict" }
```

| Kode | Status | Dipakai saat |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | Input tidak valid |
| `INVALID_CODE` | 400 | Kode atau `resetToken` salah atau kedaluwarsa |
| `INVALID_FILE` | 400 | File foto tidak diterima (Rilis 2) |
| `INVALID_CREDENTIALS` | 401 | Email atau password salah |
| `UNAUTHORIZED` | 401 | Token tidak ada atau habis |
| `EMAIL_NOT_VERIFIED` | 403 | Login dengan email yang belum diverifikasi |
| `NOT_FOUND` | 404 | Alamat endpoint tidak ada |
| `TASK_NOT_FOUND` | 404 | Tugas tidak ada, id bukan uuid, atau milik user lain |
| `EMAIL_TAKEN` | 409 | Register dengan email yang sudah terverifikasi |
| `PAYLOAD_TOO_LARGE` | 413 | Body melebihi batas ukuran |
| `TOO_MANY_REQUESTS` | 429 | Melewati batas request |
| `INTERNAL_ERROR` | 500 | Error server; detail tidak dikirim ke client |
