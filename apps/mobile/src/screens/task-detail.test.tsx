import { act, screen, waitFor } from '@testing-library/react-native';
import { ApiError, api, type Task } from '@/lib/api';
import { GONE_REDIRECT_MS } from '@/lib/use-gone-redirect';
import { lastSocket, renderTasks, router } from '@/test/render';
import { TaskDetailScreen } from './task-detail';

const listrik: Task = {
  id: 't1',
  title: 'Bayar tagihan listrik',
  done: false,
  photoUrl: null,
  createdAt: '2026-12-11T07:00:00.000Z',
  updatedAt: '2026-12-11T07:00:00.000Z',
};

async function renderDetail(tasks: Task[] = [listrik]) {
  const list = jest.spyOn(api, 'listTasks').mockResolvedValue(tasks);
  const result = await renderTasks(<TaskDetailScreen id="t1" />);
  return { list, ...result };
}

describe('Detail tugas', () => {
  it('judul, status, Ubah, dan Hapus', async () => {
    const { user } = await renderDetail();
    expect(await screen.findByRole('header', { name: 'Bayar tagihan listrik' })).toBeOnTheScreen();
    expect(screen.getByText('Belum selesai')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Ubah' }));
    expect(router.push).toHaveBeenCalledWith('/tasks/t1/edit');
    await user.press(screen.getByRole('button', { name: 'Kembali' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('tugas selesai: status Selesai dan judul dicoret', async () => {
    await renderDetail([{ ...listrik, done: true }]);
    expect(await screen.findByText('Selesai')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Bayar tagihan listrik' })).toHaveStyle({
      textDecorationLine: 'line-through',
    });
  });

  it('Hapus dengan konfirmasi: kembali ke daftar dan tugas dihapus', async () => {
    const remove = jest.spyOn(api, 'deleteTask').mockResolvedValue(undefined);
    const { user } = await renderDetail();
    await screen.findByRole('header', { name: 'Bayar tagihan listrik' });

    await user.press(screen.getByRole('button', { name: 'Hapus' }));
    expect(screen.getByText('Hapus tugas ini?')).toBeOnTheScreen();
    await user.press(screen.getAllByRole('button', { name: 'Hapus' }).at(-1)!);

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith('t1');
  });

  it('hapus gagal: pesan di bawah layar', async () => {
    jest.spyOn(api, 'deleteTask').mockRejectedValue(new ApiError(0, 'NETWORK'));
    const { user } = await renderDetail();
    await screen.findByRole('header', { name: 'Bayar tagihan listrik' });
    await user.press(screen.getByRole('button', { name: 'Hapus' }));
    await user.press(screen.getAllByRole('button', { name: 'Hapus' }).at(-1)!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas gagal dihapus. Coba lagi.');
  });

  it('diubah di perangkat lain: judul dan status ikut berubah', async () => {
    const { list } = await renderDetail();
    await screen.findByRole('header', { name: 'Bayar tagihan listrik' });

    list.mockResolvedValue([{ ...listrik, title: 'Bayar listrik', done: true }]);
    await act(async () => lastSocket().serverEmit('task:updated', { taskId: 't1' }));
    expect(screen.getByRole('header', { name: 'Bayar listrik' })).toBeOnTheScreen();
    expect(screen.getByText('Selesai')).toBeOnTheScreen();
  });

  it('dihapus di perangkat lain: "Tugas sudah dihapus", lalu kembali ke daftar', async () => {
    jest.useFakeTimers();
    const { list } = await renderDetail();
    await screen.findByRole('header', { name: 'Bayar tagihan listrik' });

    list.mockResolvedValue([]);
    await act(async () => lastSocket().serverEmit('task:deleted', { taskId: 't1' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Tugas sudah dihapus');
    expect(screen.queryByRole('button', { name: 'Ubah' })).not.toBeOnTheScreen();
    expect(router.dismissTo).not.toHaveBeenCalled();

    await act(async () => jest.advanceTimersByTime(GONE_REDIRECT_MS));
    expect(router.dismissTo).toHaveBeenCalledWith('/tasks');
    jest.useRealTimers();
  });

  it('tugas tidak ada di daftar: "Tugas sudah dihapus"', async () => {
    await renderDetail([]);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Tugas sudah dihapus'));
  });

  it('koneksi putus: "Menyambung lagi…"', async () => {
    await renderDetail();
    await screen.findByRole('header', { name: 'Bayar tagihan listrik' });
    await act(async () => lastSocket().networkDrop());
    expect(screen.getByText('Menyambung lagi…')).toBeOnTheScreen();
  });
});
