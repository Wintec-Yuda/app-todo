import { type Page, expect, test } from '@playwright/test';

const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://localhost:8025';
const PASSWORD = 'rahasia-e2e-123';

/** Kode 6 angka dari email terakhir untuk alamat ini di Mailpit. */
async function codeFromMailpit(to: string): Promise<string> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const search = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    if (messages.length > 0) {
      const message = await fetch(`${MAILPIT_URL}/api/v1/message/${messages[0]!.ID}`);
      const { Text } = (await message.json()) as { Text: string };
      const code = /\b(\d{6})\b/.exec(Text)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Email untuk ${to} tidak masuk ke Mailpit`);
}

/** Judul tugas di daftar, sesuai urutan tampil. */
const titles = (page: Page) => page.getByRole('main').getByRole('listitem').getByRole('link');

// Satu test saja, karena register dibatasi 5 request per menit per alamat IP.
test('daftar, tambah, selesai, ubah, detail, hapus, keluar, masuk lagi, dua tab sinkron, dan tugas yang tidak ada', async ({
  page,
  context,
}) => {
  const email = `e2e-${Date.now()}@contoh.test`;

  // Daftar dan verifikasi: langsung masuk ke daftar tugas yang masih kosong.
  await page.goto('/register');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Daftar' }).click();
  await expect(page).toHaveURL(/\/verify$/);
  await page.getByLabel('Kode').fill(await codeFromMailpit(email));
  await page.getByRole('button', { name: 'Verifikasi' }).click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page.getByText('Belum ada tugas')).toBeVisible();

  // Judul terlalu panjang ditolak di form.
  const input = page.getByRole('textbox', { name: 'Tugas baru' });
  const add = page.getByRole('button', { name: 'Tambah', exact: true });
  await input.fill('a'.repeat(101));
  await input.blur();
  await expect(page.getByText('Judul maksimal 100 karakter')).toBeVisible();
  await expect(add).toBeDisabled();

  // Tambah: yang terbaru di atas.
  await input.fill('Beli sabun');
  await add.click();
  await expect(titles(page)).toHaveText(['Beli sabun']);
  await input.fill('Bayar tagihan listrik');
  await add.click();
  await expect(titles(page)).toHaveText(['Bayar tagihan listrik', 'Beli sabun']);
  await expect(page.getByText('2 belum selesai')).toBeVisible();

  // Tandai selesai: pindah ke kelompok Selesai dan tetap begitu setelah dimuat ulang.
  await page.getByRole('checkbox', { name: 'Beli sabun' }).check();
  const doneSection = page.getByRole('region', { name: 'Selesai' });
  await expect(doneSection.getByRole('checkbox', { name: 'Beli sabun' })).toBeChecked();
  await expect(page.getByText('1 belum selesai')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Selesai' }).getByRole('link')).toHaveText(['Beli sabun']);

  // Ubah judul di baris daftar.
  await page.getByRole('button', { name: 'Ubah Bayar tagihan listrik' }).click();
  await page.getByRole('textbox', { name: 'Judul' }).fill('Bayar tagihan listrik Desember');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(titles(page)).toHaveText(['Bayar tagihan listrik Desember', 'Beli sabun']);

  // Detail tugas dari judul, lalu kembali.
  await page.getByRole('link', { name: 'Beli sabun' }).click();
  await expect(page).toHaveURL(/\/tasks\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: 'Beli sabun' })).toBeVisible();
  await expect(page.getByText('Selesai', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Kembali' }).click();
  await expect(page).toHaveURL(/\/tasks$/);

  // Hapus dengan konfirmasi; tetap hilang setelah dimuat ulang.
  await page.getByRole('button', { name: 'Hapus Beli sabun' }).click();
  await page.getByRole('alertdialog', { name: 'Hapus tugas ini?' }).getByRole('button', { name: 'Hapus' }).click();
  await expect(titles(page)).toHaveText(['Bayar tagihan listrik Desember']);
  await page.reload();
  await expect(titles(page)).toHaveText(['Bayar tagihan listrik Desember']);

  // Keluar, lalu masuk lagi: data tetap ada.
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await page.getByRole('menuitem', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/tasks');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(titles(page)).toHaveText(['Bayar tagihan listrik Desember']);

  // Dua tab (realtime): perubahan di satu tab tampil di tab lain tanpa dimuat ulang.
  const other = await context.newPage();
  await other.goto('/tasks');
  await expect(titles(other)).toHaveText(['Bayar tagihan listrik Desember']);
  await input.fill('Dari tab pertama');
  await add.click();
  await expect(titles(other)).toHaveText(['Dari tab pertama', 'Bayar tagihan listrik Desember']);
  await other.getByRole('checkbox', { name: 'Dari tab pertama' }).check();
  await expect(page.getByRole('region', { name: 'Selesai' }).getByRole('link')).toHaveText(['Dari tab pertama']);

  // Tab pertama membuka detail; tab kedua menghapus tugas itu.
  await page.getByRole('link', { name: 'Dari tab pertama' }).click();
  await expect(page.getByRole('heading', { name: 'Dari tab pertama' })).toBeVisible();
  await other.getByRole('button', { name: 'Hapus Dari tab pertama' }).click();
  await other.getByRole('alertdialog', { name: 'Hapus tugas ini?' }).getByRole('button', { name: 'Hapus' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Tugas sudah dihapus');
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(titles(page)).toHaveText(['Bayar tagihan listrik Desember']);
  await other.close();

  // Tugas yang tidak ada (atau milik user lain): pesan, lalu kembali ke daftar.
  await page.goto('/tasks/00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Tugas sudah dihapus');
  await expect(page).toHaveURL(/\/tasks$/);
});
