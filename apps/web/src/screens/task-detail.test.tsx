import { act, screen, within } from '@testing-library/react';
import { ApiError, SessionExpiredError, type Task, api } from '@/lib/api';
import { renderScreen, router } from '@/test/render';
import { lastSocket } from '@/test/socket';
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

describe('Detail tugas: realtime', () => {
  const serverEmit = (event: string, taskId: string) => act(() => lastSocket().serverEmit(event, { taskId }));

  it('tugas ini diubah di perangkat lain: diambil ulang dan tampil', async () => {
    const get = vi.spyOn(api, 'getTask').mockResolvedValueOnce(prd).mockResolvedValue({ ...prd, done: true });
    renderScreen(<TaskDetailScreen id="b" />);
    await screen.findByRole('heading', { name: 'Belajar PRD' });

    await serverEmit('task:updated', 'b');
    expect(await screen.findByText('Selesai')).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('event untuk tugas lain diabaikan', async () => {
    const get = vi.spyOn(api, 'getTask').mockResolvedValue(prd);
    renderScreen(<TaskDetailScreen id="b" />);
    await screen.findByRole('heading', { name: 'Belajar PRD' });

    await serverEmit('task:updated', 'a');
    await serverEmit('task:deleted', 'a');
    await serverEmit('task:created', 'c');
    expect(get).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: 'Belajar PRD' })).toBeInTheDocument();
  });

  it('tugas ini dihapus di perangkat lain: "Tugas sudah dihapus", lalu kembali ke daftar', async () => {
    vi.spyOn(api, 'getTask').mockResolvedValue(prd);
    renderScreen(<TaskDetailScreen id="b" />);
    await screen.findByRole('heading', { name: 'Belajar PRD' });

    await serverEmit('task:deleted', 'b');
    expect(screen.getByRole('alert')).toHaveTextContent('Tugas sudah dihapus');
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/tasks'), { timeout: GONE_REDIRECT_MS + 1000 });
  });

  it('form Ubah terbuka saat tugas berganti di perangkat lain: ketikan user tidak ditimpa', async () => {
    vi.spyOn(api, 'getTask').mockResolvedValueOnce(prd).mockResolvedValue({ ...prd, title: 'Judul dari HP' });
    const update = vi.spyOn(api, 'updateTask').mockResolvedValue({ ...prd, title: 'Judul dari web' });
    const { user } = renderScreen(<TaskDetailScreen id="b" />);

    await user.click(await screen.findByRole('button', { name: 'Ubah' }));
    const input = screen.getByRole('textbox', { name: 'Judul' });
    await user.clear(input);
    await user.type(input, 'Judul dari web');

    await serverEmit('task:updated', 'b');
    await act(async () => {});
    expect(screen.getByRole('textbox', { name: 'Judul' })).toHaveValue('Judul dari web');

    await user.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(update).toHaveBeenCalledWith('b', { title: 'Judul dari web' });
    expect(await screen.findByRole('heading', { name: 'Judul dari web' })).toBeInTheDocument();
  });

  it('menghapus dari layar ini: event miliknya sendiri tidak menampilkan "Tugas sudah dihapus"', async () => {
    vi.spyOn(api, 'getTask').mockResolvedValue(prd);
    let finishDelete!: () => void;
    vi.spyOn(api, 'deleteTask').mockReturnValue(new Promise<void>((resolve) => (finishDelete = resolve)));
    const { user } = renderScreen(<TaskDetailScreen id="b" />);

    await user.click(await screen.findByRole('button', { name: 'Hapus' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hapus' }));
    await serverEmit('task:deleted', 'b');
    expect(screen.queryByText('Tugas sudah dihapus')).not.toBeInTheDocument();

    await act(async () => finishDelete());
    expect(router.replace).toHaveBeenCalledWith('/tasks');
  });
});
