import { screen, within } from '@testing-library/react';
import { ApiError, SessionExpiredError, type Task, api } from '@/lib/api';
import { renderScreen, router } from '@/test/render';
import { GONE_REDIRECT_MS, TaskDetailScreen } from './task-detail';

const prd: Task = {
  id: 'b',
  title: 'Belajar PRD',
  done: false,
  photoUrl: null,
  createdAt: '2026-12-11T06:00:00.000Z',
  updatedAt: '2026-12-11T06:00:00.000Z',
};

describe('Detail tugas', () => {
  it('menampilkan judul, status, Ubah, Hapus, dan link Kembali', async () => {
    const get = vi.spyOn(api, 'getTask').mockResolvedValue(prd);
    renderScreen(<TaskDetailScreen id="b" />);

    expect(await screen.findByRole('heading', { name: 'Belajar PRD' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('b');
    expect(screen.getByText('Belum selesai')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ubah' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hapus' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kembali' })).toHaveAttribute('href', '/tasks');
  });

  it('tugas selesai berstatus Selesai', async () => {
    vi.spyOn(api, 'getTask').mockResolvedValue({ ...prd, done: true });
    renderScreen(<TaskDetailScreen id="b" />);
    expect(await screen.findByText('Selesai')).toBeInTheDocument();
  });

  it('tugas tidak ada atau milik user lain: "Tugas sudah dihapus", lalu kembali ke daftar', async () => {
    vi.spyOn(api, 'getTask').mockRejectedValue(new ApiError(404, 'TASK_NOT_FOUND'));
    renderScreen(<TaskDetailScreen id="b" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas sudah dihapus');
    expect(router.replace).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/tasks'), { timeout: GONE_REDIRECT_MS + 1000 });
  });

  it('sesi habis: kembali ke Login', async () => {
    vi.spyOn(api, 'getTask').mockRejectedValue(new SessionExpiredError());
    renderScreen(<TaskDetailScreen id="b" />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
  });

  it('gagal memuat: Coba lagi memuat ulang', async () => {
    vi.spyOn(api, 'getTask').mockRejectedValueOnce(new ApiError(0, 'NETWORK')).mockResolvedValue(prd);
    const { user } = renderScreen(<TaskDetailScreen id="b" />);

    await user.click(await screen.findByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByRole('heading', { name: 'Belajar PRD' })).toBeInTheDocument();
  });

  it('Ubah: form judul, Simpan mengganti judul', async () => {
    vi.spyOn(api, 'getTask').mockResolvedValue(prd);
    const update = vi.spyOn(api, 'updateTask').mockResolvedValue({ ...prd, title: 'Belajar PRD bab 2' });
    const { user } = renderScreen(<TaskDetailScreen id="b" />);

    await user.click(await screen.findByRole('button', { name: 'Ubah' }));
    expect(screen.getByRole('heading', { name: 'Ubah tugas' })).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Judul' }), ' bab 2');
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(update).toHaveBeenCalledWith('b', { title: 'Belajar PRD bab 2' });
    expect(await screen.findByRole('heading', { name: 'Belajar PRD bab 2' })).toBeInTheDocument();
  });

  it('Ubah gagal: pesan tampil, judul lama tetap setelah Batal', async () => {
    vi.spyOn(api, 'getTask').mockResolvedValue(prd);
    vi.spyOn(api, 'updateTask').mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR'));
    const { user } = renderScreen(<TaskDetailScreen id="b" />);

    await user.click(await screen.findByRole('button', { name: 'Ubah' }));
    await user.type(screen.getByRole('textbox', { name: 'Judul' }), ' bab 2');
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Perubahan gagal disimpan');
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    expect(screen.getByRole('heading', { name: 'Belajar PRD' })).toBeInTheDocument();
  });

  it('Hapus: konfirmasi, lalu kembali ke daftar', async () => {
    vi.spyOn(api, 'getTask').mockResolvedValue(prd);
    const del = vi.spyOn(api, 'deleteTask').mockResolvedValue(undefined);
    const { user } = renderScreen(<TaskDetailScreen id="b" />);

    await user.click(await screen.findByRole('button', { name: 'Hapus' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hapus' }));

    expect(del).toHaveBeenCalledWith('b');
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/tasks'));
  });

  it('Hapus gagal: tetap di detail dengan pesan', async () => {
    vi.spyOn(api, 'getTask').mockResolvedValue(prd);
    vi.spyOn(api, 'deleteTask').mockRejectedValue(new ApiError(0, 'NETWORK'));
    const { user } = renderScreen(<TaskDetailScreen id="b" />);

    await user.click(await screen.findByRole('button', { name: 'Hapus' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hapus' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas gagal dihapus');
    expect(screen.getByRole('heading', { name: 'Belajar PRD' })).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
