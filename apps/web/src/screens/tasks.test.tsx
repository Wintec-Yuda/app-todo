import { act, screen, within } from '@testing-library/react';
import { ApiError, SessionExpiredError, type Task, api } from '@/lib/api';
import { renderScreen, router } from '@/test/render';
import { lastSocket } from '@/test/socket';
import { TasksScreen } from './tasks';

function task(id: string, title: string, done = false, createdAt = '2026-12-11T05:00:00.000Z'): Task {
  return { id, title, done, photoUrl: null, createdAt, updatedAt: createdAt };
}

const listrik = task('a', 'Bayar tagihan listrik', false, '2026-12-11T07:00:00.000Z');
const prd = task('b', 'Belajar PRD', false, '2026-12-11T06:00:00.000Z');
const sabun = task('c', 'Beli sabun', true, '2026-12-11T08:00:00.000Z');

/** Judul tugas sesuai urutan tampil (link judul di tiap baris). */
function titles() {
  return screen.queryAllByRole('link').map((link) => link.textContent);
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Daftar tugas: sesi dan Logout', () => {
  it('sesi aktif: halaman tugas tampil', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([]);
    renderScreen(<TasksScreen />);
    expect(await screen.findByRole('heading', { name: 'Tugas saya' })).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('tanpa sesi atau sesi habis: kembali ke Login', async () => {
    vi.spyOn(api, 'listTasks').mockRejectedValue(new SessionExpiredError());
    renderScreen(<TasksScreen />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
  });

  it('gagal memuat: pesan error dan tombol Coba lagi', async () => {
    const list = vi.spyOn(api, 'listTasks').mockRejectedValueOnce(new ApiError(0, 'NETWORK')).mockResolvedValue([]);
    const { user } = renderScreen(<TasksScreen />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Tidak bisa terhubung ke server');
    await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByRole('heading', { name: 'Tugas saya' })).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('Pengaturan > Keluar: logout lalu ke Login', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([]);
    const logout = vi.spyOn(api, 'logout').mockResolvedValue(undefined);
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Pengaturan' }));
    await user.click(screen.getByRole('menuitem', { name: 'Keluar' }));

    expect(logout).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/login');
  });
});

describe('Daftar tugas: isi', () => {
  it('belum selesai di atas (terbaru dulu), lalu kelompok Selesai yang dicoret', async () => {
    // Urutan dari API sengaja diacak: layar tetap mengurutkan.
    vi.spyOn(api, 'listTasks').mockResolvedValue([sabun, prd, listrik]);
    renderScreen(<TasksScreen />);

    await screen.findByRole('heading', { name: 'Tugas saya' });
    expect(titles()).toEqual(['Bayar tagihan listrik', 'Belajar PRD', 'Beli sabun']);
    expect(screen.getByText('2 belum selesai')).toBeInTheDocument();

    const doneSection = screen.getByRole('region', { name: 'Selesai' });
    expect(within(doneSection).getByRole('checkbox', { name: 'Beli sabun' })).toBeChecked();
    expect(within(doneSection).getByRole('link', { name: 'Beli sabun' })).toHaveClass('line-through');
    expect(screen.getByRole('link', { name: 'Belajar PRD' })).toHaveAttribute('href', '/tasks/b');
  });

  it('kosong: "Belum ada tugas", dan Tambah tugas memindahkan fokus ke input', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([]);
    const { user } = renderScreen(<TasksScreen />);

    expect(await screen.findByText('Belum ada tugas')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tambah tugas' }));
    expect(screen.getByRole('textbox', { name: 'Tugas baru' })).toHaveFocus();
  });
});

describe('Daftar tugas: tambah', () => {
  it('menambah tugas di paling atas lalu mengosongkan input', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    const create = vi.spyOn(api, 'createTask').mockResolvedValue(task('n', 'Cuci mobil', false, '2026-12-11T09:00:00.000Z'));
    const { user } = renderScreen(<TasksScreen />);

    const input = await screen.findByRole('textbox', { name: 'Tugas baru' });
    await user.type(input, '  Cuci mobil  ');
    await user.click(screen.getByRole('button', { name: 'Tambah' }));

    expect(create).toHaveBeenCalledWith('Cuci mobil');
    await vi.waitFor(() => expect(titles()).toEqual(['Cuci mobil', 'Belajar PRD']));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();

    // Meninggalkan input yang kosong lagi tidak memunculkan error.
    await user.tab();
    expect(screen.queryByText('Judul wajib diisi')).not.toBeInTheDocument();
  });

  it('Tambah nonaktif selama judul kosong atau lebih dari 100 karakter; error muncul setelah input ditinggalkan', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([]);
    const create = vi.spyOn(api, 'createTask');
    const { user } = renderScreen(<TasksScreen />);

    const input = await screen.findByRole('textbox', { name: 'Tugas baru' });
    const add = screen.getByRole('button', { name: 'Tambah' });
    expect(add).toBeDisabled();
    expect(screen.getByText('Maksimal 100 karakter')).toBeInTheDocument();

    await user.type(input, '   ');
    expect(add).toBeDisabled();
    expect(screen.queryByText('Judul wajib diisi')).not.toBeInTheDocument();
    await user.tab();
    expect(await screen.findByText('Judul wajib diisi')).toBeInTheDocument();

    await user.clear(input);
    await user.click(input);
    await user.paste('a'.repeat(101));
    expect(await screen.findByText('Judul maksimal 100 karakter')).toBeInTheDocument();
    expect(add).toBeDisabled();

    await user.keyboard('{Backspace}');
    await vi.waitFor(() => expect(add).toBeEnabled());
    expect(screen.queryByText('Judul maksimal 100 karakter')).not.toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('tombol nonaktif dengan loading saat mengirim', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([]);
    const pending = deferred<Task>();
    vi.spyOn(api, 'createTask').mockReturnValue(pending.promise);
    const { user } = renderScreen(<TasksScreen />);

    await user.type(await screen.findByRole('textbox', { name: 'Tugas baru' }), 'Cuci mobil');
    await user.click(screen.getByRole('button', { name: 'Tambah' }));
    const add = screen.getByRole('button', { name: 'Tambah' });
    expect(add).toBeDisabled();
    expect(add).toHaveAttribute('aria-busy', 'true');

    pending.resolve(task('n', 'Cuci mobil'));
    await vi.waitFor(() => expect(titles()).toEqual(['Cuci mobil']));
  });

  it('gagal: pesan di bawah layar, daftar tidak berubah, isi input tetap', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    vi.spyOn(api, 'createTask').mockRejectedValue(new ApiError(0, 'NETWORK'));
    const { user } = renderScreen(<TasksScreen />);

    const input = await screen.findByRole('textbox', { name: 'Tugas baru' });
    await user.type(input, 'Cuci mobil');
    await user.click(screen.getByRole('button', { name: 'Tambah' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas gagal ditambahkan');
    expect(titles()).toEqual(['Belajar PRD']);
    expect(input).toHaveValue('Cuci mobil');
  });

  it('sesi habis saat menambah: kembali ke Login', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([]);
    vi.spyOn(api, 'createTask').mockRejectedValue(new SessionExpiredError());
    const { user } = renderScreen(<TasksScreen />);

    await user.type(await screen.findByRole('textbox', { name: 'Tugas baru' }), 'Cuci mobil');
    await user.click(screen.getByRole('button', { name: 'Tambah' }));
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
  });
});

describe('Daftar tugas: centang selesai', () => {
  it('langsung pindah ke kelompok Selesai, lalu memakai jawaban API', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([listrik, prd]);
    const pending = deferred<Task>();
    const update = vi.spyOn(api, 'updateTask').mockReturnValue(pending.promise);
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('checkbox', { name: 'Belajar PRD' }));

    expect(update).toHaveBeenCalledWith('b', { done: true });
    const doneSection = screen.getByRole('region', { name: 'Selesai' });
    expect(within(doneSection).getByRole('checkbox', { name: 'Belajar PRD' })).toBeChecked();
    expect(screen.getByText('1 belum selesai')).toBeInTheDocument();

    pending.resolve({ ...prd, done: true });
    await vi.waitFor(() => expect(within(doneSection).getByRole('checkbox', { name: 'Belajar PRD' })).toBeEnabled());
  });

  it('gagal: dikembalikan seperti semula dan pesan tampil', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([listrik, prd]);
    vi.spyOn(api, 'updateTask').mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR'));
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('checkbox', { name: 'Belajar PRD' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Status tugas gagal diubah');
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).not.toBeChecked();
    expect(screen.queryByRole('region', { name: 'Selesai' })).not.toBeInTheDocument();
    expect(titles()).toEqual(['Bayar tagihan listrik', 'Belajar PRD']);
  });

  it('tugas sudah dihapus di perangkat lain: dibuang dari daftar dengan pesan', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([listrik, prd]);
    vi.spyOn(api, 'updateTask').mockRejectedValue(new ApiError(404, 'TASK_NOT_FOUND'));
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('checkbox', { name: 'Belajar PRD' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas sudah dihapus');
    expect(titles()).toEqual(['Bayar tagihan listrik']);
  });
});

describe('Daftar tugas: ubah', () => {
  it('ikon Ubah membuka form di baris itu; Simpan mengganti judul', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([listrik, prd]);
    const update = vi.spyOn(api, 'updateTask').mockResolvedValue({ ...prd, title: 'Belajar PRD bab 2' });
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Ubah Belajar PRD' }));
    const input = screen.getByRole('textbox', { name: 'Judul' });
    expect(input).toHaveValue('Belajar PRD');
    expect(input).toHaveFocus();

    await user.type(input, ' bab 2');
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(update).toHaveBeenCalledWith('b', { title: 'Belajar PRD bab 2' });
    await vi.waitFor(() => expect(titles()).toEqual(['Bayar tagihan listrik', 'Belajar PRD bab 2']));
    expect(screen.queryByRole('textbox', { name: 'Judul' })).not.toBeInTheDocument();
  });

  it('Batal atau Escape menutup form tanpa mengubah apa pun', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    const update = vi.spyOn(api, 'updateTask');
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Ubah Belajar PRD' }));
    await user.type(screen.getByRole('textbox', { name: 'Judul' }), ' x');
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    expect(titles()).toEqual(['Belajar PRD']);

    await user.click(screen.getByRole('button', { name: 'Ubah Belajar PRD' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Judul' })).not.toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it('judul dikosongkan: error setelah input ditinggalkan dan Simpan nonaktif', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Ubah Belajar PRD' }));
    const save = screen.getByRole('button', { name: 'Simpan' });
    await vi.waitFor(() => expect(save).toBeEnabled());

    await user.clear(screen.getByRole('textbox', { name: 'Judul' }));
    expect(save).toBeDisabled();
    await user.tab();
    expect(await screen.findByText('Judul wajib diisi')).toBeInTheDocument();
  });

  it('gagal menyimpan: pesan tampil, judul di daftar tetap, form tetap terbuka', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    vi.spyOn(api, 'updateTask').mockRejectedValue(new ApiError(0, 'NETWORK'));
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Ubah Belajar PRD' }));
    await user.type(screen.getByRole('textbox', { name: 'Judul' }), ' bab 2');
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Perubahan gagal disimpan');
    expect(screen.getByRole('textbox', { name: 'Judul' })).toHaveValue('Belajar PRD bab 2');
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    expect(titles()).toEqual(['Belajar PRD']);
  });
});

describe('Daftar tugas: hapus', () => {
  it('meminta konfirmasi; Batal tidak menghapus', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    const del = vi.spyOn(api, 'deleteTask');
    const { user } = renderScreen(<TasksScreen />);

    const trigger = await screen.findByRole('button', { name: 'Hapus Belajar PRD' });
    await user.click(trigger);
    const dialog = screen.getByRole('alertdialog', { name: 'Hapus tugas ini?' });
    expect(within(dialog).getByRole('button', { name: 'Batal' })).toHaveFocus();

    await user.click(within(dialog).getByRole('button', { name: 'Batal' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(del).not.toHaveBeenCalled();
    expect(titles()).toEqual(['Belajar PRD']);
  });

  it('Escape menutup konfirmasi', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Hapus Belajar PRD' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('Hapus: tugas langsung hilang dari daftar', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([listrik, prd]);
    const del = vi.spyOn(api, 'deleteTask').mockResolvedValue(undefined);
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Hapus Belajar PRD' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hapus' }));

    expect(del).toHaveBeenCalledWith('b');
    expect(titles()).toEqual(['Bayar tagihan listrik']);
  });

  it('gagal: tugas kembali di tempatnya dan pesan tampil', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([listrik, prd]);
    vi.spyOn(api, 'deleteTask').mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR'));
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Hapus Bayar tagihan listrik' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hapus' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas gagal dihapus');
    expect(titles()).toEqual(['Bayar tagihan listrik', 'Belajar PRD']);
  });

  it('sudah dihapus di perangkat lain: tetap hilang tanpa pesan gagal', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    vi.spyOn(api, 'deleteTask').mockRejectedValue(new ApiError(404, 'TASK_NOT_FOUND'));
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Hapus Belajar PRD' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hapus' }));

    expect(await screen.findByText('Belum ada tugas')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Daftar tugas: realtime', () => {
  /** Server mengirim kabar; layar mengambil ulang daftar. */
  const serverEmit = (event: string, taskId: string) => act(() => lastSocket().serverEmit(event, { taskId }));

  it('event dari perangkat lain: daftar diambil ulang tanpa spinner', async () => {
    const list = vi.spyOn(api, 'listTasks').mockResolvedValueOnce([prd]).mockResolvedValue([listrik, prd]);
    renderScreen(<TasksScreen />);
    await screen.findByRole('link', { name: 'Belajar PRD' });

    await serverEmit('task:created', 'a');
    expect(await screen.findByRole('link', { name: 'Bayar tagihan listrik' })).toBeInTheDocument();
    expect(titles()).toEqual(['Bayar tagihan listrik', 'Belajar PRD']);
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('tersambung (juga yang pertama): daftar diambil ulang supaya tidak ada yang terlewat', async () => {
    const list = vi.spyOn(api, 'listTasks').mockResolvedValueOnce([prd]).mockResolvedValue([prd, sabun]);
    renderScreen(<TasksScreen />);
    await screen.findByRole('link', { name: 'Belajar PRD' });

    act(() => lastSocket().serverConnect());
    expect(await screen.findByRole('link', { name: 'Beli sabun' })).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('banyak event selama daftar diambil: digabung menjadi satu pengambilan lagi', async () => {
    const pendingList = deferred<Task[]>();
    const list = vi
      .spyOn(api, 'listTasks')
      .mockResolvedValueOnce([prd])
      .mockReturnValueOnce(pendingList.promise)
      .mockResolvedValue([listrik, prd]);
    renderScreen(<TasksScreen />);
    await screen.findByRole('link', { name: 'Belajar PRD' });

    await serverEmit('task:created', 'a');
    await serverEmit('task:updated', 'a');
    await serverEmit('task:updated', 'b');
    expect(list).toHaveBeenCalledTimes(2);

    await act(async () => pendingList.resolve([prd]));
    expect(await screen.findByRole('link', { name: 'Bayar tagihan listrik' })).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(3);
  });

  it('koneksi putus: "Menyambung lagi…" tampil, hilang setelah tersambung', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    renderScreen(<TasksScreen />);
    await screen.findByRole('link', { name: 'Belajar PRD' });
    act(() => lastSocket().serverConnect());
    expect(screen.queryByText('Menyambung lagi…')).not.toBeInTheDocument();

    act(() => lastSocket().networkDrop());
    expect(screen.getByRole('status')).toHaveTextContent('Menyambung lagi…');

    act(() => lastSocket().serverConnect());
    expect(screen.queryByText('Menyambung lagi…')).not.toBeInTheDocument();
  });

  it('centang yang belum dijawab API tidak ditimpa oleh daftar dari server', async () => {
    const update = deferred<Task>();
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    vi.spyOn(api, 'updateTask').mockReturnValue(update.promise);
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('checkbox', { name: 'Belajar PRD' }));
    await serverEmit('task:updated', 'b');
    await act(async () => {});
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).toBeChecked();

    await act(async () => update.resolve({ ...prd, done: true }));
    expect(screen.getByRole('checkbox', { name: 'Belajar PRD' })).toBeChecked();
  });

  it('tugas yang sedang diubah berganti di perangkat lain: ketikan user tidak ditimpa', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValueOnce([prd]).mockResolvedValue([{ ...prd, title: 'Judul dari HP' }]);
    const update = vi.spyOn(api, 'updateTask').mockResolvedValue({ ...prd, title: 'Judul dari web' });
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Ubah Belajar PRD' }));
    const input = screen.getByRole('textbox', { name: 'Judul' });
    await user.clear(input);
    await user.type(input, 'Judul dari web');

    await serverEmit('task:updated', 'b');
    await act(async () => {});
    expect(screen.getByRole('textbox', { name: 'Judul' })).toHaveValue('Judul dari web');

    await user.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(update).toHaveBeenCalledWith('b', { title: 'Judul dari web' });
    expect(await screen.findByRole('link', { name: 'Judul dari web' })).toBeInTheDocument();
  });

  it('tugas yang sedang diubah dihapus di perangkat lain: form ditutup dengan pesan', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValueOnce([listrik, prd]).mockResolvedValue([listrik]);
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Ubah Belajar PRD' }));
    await serverEmit('task:deleted', 'b');

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas sudah dihapus');
    expect(screen.queryByRole('textbox', { name: 'Judul' })).not.toBeInTheDocument();
    expect(titles()).toEqual(['Bayar tagihan listrik']);
  });

  it('Logout memutus koneksi realtime sebelum memanggil API', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([]);
    const socket = { closedAtLogout: false };
    vi.spyOn(api, 'logout').mockImplementation(async () => {
      socket.closedAtLogout = lastSocket().closed;
    });
    const { user } = renderScreen(<TasksScreen />);

    await user.click(await screen.findByRole('button', { name: 'Pengaturan' }));
    await user.click(screen.getByRole('menuitem', { name: 'Keluar' }));

    expect(socket.closedAtLogout).toBe(true);
    expect(router.replace).toHaveBeenCalledWith('/login');
  });

  it('sesi habis saat menyambung lagi: kembali ke Login', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ statusCode: 401, code: 'UNAUTHORIZED' }), { status: 401 }),
    );
    renderScreen(<TasksScreen />);
    await screen.findByRole('link', { name: 'Belajar PRD' });

    act(() => lastSocket().serverReject());
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
  });

  it('layar ditutup: koneksi diputus', async () => {
    vi.spyOn(api, 'listTasks').mockResolvedValue([]);
    const { unmount } = renderScreen(<TasksScreen />);
    await screen.findByRole('heading', { name: 'Tugas saya' });
    unmount();
    expect(lastSocket().closed).toBe(true);
  });
});
