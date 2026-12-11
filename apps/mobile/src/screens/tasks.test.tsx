import { act, screen, waitFor, within } from '@testing-library/react-native';
import { ApiError, api, SessionExpiredError, type Task } from '@/lib/api';
import { lastSocket, renderTasks, router } from '@/test/render';
import { TasksScreen } from './tasks';

function task(id: string, title: string, done = false, createdAt = '2026-12-11T05:00:00.000Z'): Task {
  return { id, title, done, photoUrl: null, createdAt, updatedAt: createdAt };
}

const listrik = task('t1', 'Bayar tagihan listrik', false, '2026-12-11T07:00:00.000Z');
const prd = task('t2', 'Belajar PRD', false, '2026-12-11T06:00:00.000Z');
const sabun = task('t3', 'Beli sabun', true, '2026-12-11T08:00:00.000Z');

/** Promise yang diselesaikan test, untuk memeriksa layar saat API belum menjawab. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function renderList(tasks: Task[] = [prd, sabun, listrik]) {
  const list = jest.spyOn(api, 'listTasks').mockResolvedValue(tasks);
  const result = await renderTasks(<TasksScreen />);
  await screen.findByRole('header', { name: 'Tugas saya' });
  if (tasks.length) await screen.findByText(tasks[0].title);
  return { list, ...result };
}

const titles = () => screen.queryAllByRole('link').map((x) => within(x).getByText(/.+/).props.children as string);

describe('Daftar tugas', () => {
  it('belum selesai di atas (terbaru dulu), lalu kelompok Selesai yang dicoret', async () => {
    await renderList();
    expect(titles()).toEqual(['Bayar tagihan listrik', 'Belajar PRD', 'Beli sabun']);
    expect(screen.getByText('2 belum selesai')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Selesai' })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Beli sabun' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).not.toBeChecked();
    expect(screen.getByText('Beli sabun')).toHaveStyle({ textDecorationLine: 'line-through' });
    expect(screen.getByRole('button', { name: 'Ubah Belajar PRD' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Hapus Belajar PRD' })).toBeOnTheScreen();
  });

  it('kosong: "Belum ada tugas" dan Tambah tugas', async () => {
    const { user } = await renderList([]);
    expect(await screen.findByText('Belum ada tugas')).toBeOnTheScreen();
    expect(screen.queryByText(/belum selesai/)).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Tambah tugas' }));
    expect(router.push).toHaveBeenCalledWith('/tasks/new');
  });

  it('ketuk judul ke Detail, pensil ke Ubah, Tambah tugas ke layar Tambah', async () => {
    const { user } = await renderList();
    await user.press(screen.getByText('Belajar PRD'));
    expect(router.push).toHaveBeenLastCalledWith('/tasks/t2');
    await user.press(screen.getByRole('button', { name: 'Ubah Belajar PRD' }));
    expect(router.push).toHaveBeenLastCalledWith('/tasks/t2/edit');
    await user.press(screen.getByRole('button', { name: 'Tambah tugas' }));
    expect(router.push).toHaveBeenLastCalledWith('/tasks/new');
  });

  it('sesi habis: kembali ke Login', async () => {
    jest.spyOn(api, 'listTasks').mockRejectedValue(new SessionExpiredError());
    await renderTasks(<TasksScreen />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
  });

  it('gagal memuat: pesan dan Coba lagi', async () => {
    const list = jest
      .spyOn(api, 'listTasks')
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK'))
      .mockResolvedValueOnce([prd]);
    const { user } = await renderTasks(<TasksScreen />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/koneksi/i);
    await user.press(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByText('Belajar PRD')).toBeOnTheScreen();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('centang: langsung pindah ke Selesai, checkbox nonaktif sampai API menjawab', async () => {
    const answer = deferred<Task>();
    const update = jest.spyOn(api, 'updateTask').mockReturnValue(answer.promise);
    const { user } = await renderList();

    await user.press(screen.getByRole('checkbox', { name: 'Belajar PRD' }));
    expect(update).toHaveBeenCalledWith('t2', { done: true });
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).toBeDisabled();
    expect(screen.getByText('1 belum selesai')).toBeOnTheScreen();

    await act(async () => answer.resolve({ ...prd, done: true }));
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).toBeEnabled();
    expect(titles()).toEqual(['Bayar tagihan listrik', 'Beli sabun', 'Belajar PRD']);
  });

  it('centang gagal: dikembalikan dan pesan di bawah layar', async () => {
    jest.spyOn(api, 'updateTask').mockRejectedValue(new ApiError(0, 'NETWORK'));
    const { user } = await renderList();
    await user.press(screen.getByRole('checkbox', { name: 'Belajar PRD' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Status tugas gagal diubah. Coba lagi.');
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).not.toBeChecked();
    expect(screen.getByText('2 belum selesai')).toBeOnTheScreen();
  });

  it('centang tugas yang sudah dihapus di perangkat lain: dibuang dengan pesan', async () => {
    jest.spyOn(api, 'updateTask').mockRejectedValue(new ApiError(404, 'TASK_NOT_FOUND'));
    const { user } = await renderList();
    await user.press(screen.getByRole('checkbox', { name: 'Belajar PRD' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas sudah dihapus');
    expect(screen.queryByText('Belajar PRD')).not.toBeOnTheScreen();
  });

  it('hapus meminta konfirmasi; Batal tidak menghapus', async () => {
    const remove = jest.spyOn(api, 'deleteTask');
    const { user } = await renderList();
    await user.press(screen.getByRole('button', { name: 'Hapus Belajar PRD' }));

    expect(screen.getByText('Hapus tugas ini?')).toBeOnTheScreen();
    expect(screen.getByText('Tugas yang dihapus tidak bisa dikembalikan.')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Batal' }));

    expect(screen.queryByText('Hapus tugas ini?')).not.toBeOnTheScreen();
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByText('Belajar PRD')).toBeOnTheScreen();
  });

  it('hapus dikonfirmasi: langsung hilang dari daftar', async () => {
    const remove = jest.spyOn(api, 'deleteTask').mockResolvedValue(undefined);
    const { user } = await renderList();
    await user.press(screen.getByRole('button', { name: 'Hapus Belajar PRD' }));
    await user.press(screen.getByRole('button', { name: 'Hapus' }));

    expect(remove).toHaveBeenCalledWith('t2');
    expect(screen.queryByText('Belajar PRD')).not.toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it('hapus gagal: tugas kembali dan pesan tampil', async () => {
    jest.spyOn(api, 'deleteTask').mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR'));
    const { user } = await renderList();
    await user.press(screen.getByRole('button', { name: 'Hapus Belajar PRD' }));
    await user.press(screen.getByRole('button', { name: 'Hapus' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas gagal dihapus. Coba lagi.');
    expect(titles()).toEqual(['Bayar tagihan listrik', 'Belajar PRD', 'Beli sabun']);
  });

  it('Pengaturan > Keluar: koneksi realtime diputus sebelum logout, lalu ke Login', async () => {
    const logout = jest.spyOn(api, 'logout').mockImplementation(async () => {
      expect(lastSocket().closed).toBe(true);
    });
    const { user } = await renderList();

    await user.press(screen.getByRole('button', { name: 'Pengaturan' }));
    await user.press(screen.getByRole('menuitem', { name: 'Keluar' }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith('/login');
  });
});

describe('Daftar tugas: realtime', () => {
  it('tersambung dan event dari perangkat lain: daftar diambil ulang tanpa spinner', async () => {
    const { list } = await renderList([prd]);
    const socket = lastSocket();
    expect(list).toHaveBeenCalledTimes(1);

    list.mockResolvedValue([listrik, prd]);
    await act(async () => socket.serverConnect());
    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Bayar tagihan listrik')).toBeOnTheScreen();

    list.mockResolvedValue([listrik]);
    await act(async () => socket.serverEmit('task:deleted', { taskId: 't2' }));
    expect(screen.queryByText('Belajar PRD')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Memuat…')).not.toBeOnTheScreen();
  });

  it('event yang datang selama daftar diambil digabung menjadi satu pengambilan lagi', async () => {
    const { list } = await renderList([prd]);
    const socket = lastSocket();
    const first = deferred<Task[]>();
    list.mockReturnValueOnce(first.promise).mockResolvedValue([listrik, prd, sabun]);

    await act(async () => {
      socket.serverEmit('task:created', { taskId: 't1' });
      socket.serverEmit('task:created', { taskId: 't3' });
      socket.serverEmit('task:updated', { taskId: 't2' });
    });
    await act(async () => first.resolve([listrik, prd]));

    // 1 muat awal + 1 untuk event pertama + 1 untuk gabungan event berikutnya.
    expect(list).toHaveBeenCalledTimes(3);
    expect(titles()).toEqual(['Bayar tagihan listrik', 'Belajar PRD', 'Beli sabun']);
  });

  it('tugas yang sedang dicentang memakai versi lokal saat daftar diambil ulang', async () => {
    const answer = deferred<Task>();
    jest.spyOn(api, 'updateTask').mockReturnValue(answer.promise);
    const { list, user } = await renderList([prd]);
    await user.press(screen.getByRole('checkbox', { name: 'Belajar PRD' }));

    list.mockResolvedValue([prd]);
    await act(async () => lastSocket().serverEmit('task:updated', { taskId: 't2' }));
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).toBeChecked();

    await act(async () => answer.resolve({ ...prd, done: true }));
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).toBeChecked();
  });

  it('koneksi putus: "Menyambung lagi…" sampai tersambung', async () => {
    await renderList([prd]);
    const socket = lastSocket();
    await act(async () => socket.serverConnect());
    expect(screen.queryByText('Menyambung lagi…')).not.toBeOnTheScreen();

    await act(async () => socket.networkDrop());
    expect(screen.getByText('Menyambung lagi…')).toBeOnTheScreen();

    await act(async () => socket.serverConnect());
    expect(screen.queryByText('Menyambung lagi…')).not.toBeOnTheScreen();
  });

  it('refresh sesudah koneksi ditolak dijawab 401: kembali ke Login', async () => {
    const apiModule = jest.requireActual<typeof import('@/lib/api')>('@/lib/api');
    jest.spyOn(apiModule, 'refreshSession').mockResolvedValue('expired');
    await renderList([prd]);
    await act(async () => lastSocket().serverReject());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
  });
});
