import { act, screen } from '@testing-library/react-native';
import { ApiError, api, type Task } from '@/lib/api';
import { GONE_REDIRECT_MS } from '@/lib/use-gone-redirect';
import { lastSocket, renderTasks, router } from '@/test/render';
import { EditTaskScreen, NewTaskScreen } from './task-form';

const prd: Task = {
  id: 't2',
  title: 'Belajar PRD',
  done: false,
  photoUrl: null,
  createdAt: '2026-12-11T06:00:00.000Z',
  updatedAt: '2026-12-11T06:00:00.000Z',
};

describe('Tambah tugas', () => {
  beforeEach(() => {
    jest.spyOn(api, 'listTasks').mockResolvedValue([prd]);
  });

  it('Simpan nonaktif selama judul kosong; syarat tampil sejak awal', async () => {
    await renderTasks(<NewTaskScreen />);
    expect(screen.getByRole('header', { name: 'Tambah tugas' })).toBeOnTheScreen();
    expect(screen.getByText('Maksimal 100 karakter')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeDisabled();
  });

  it('judul hanya spasi: pesan setelah input ditinggalkan', async () => {
    const { user } = await renderTasks(<NewTaskScreen />);
    await user.type(screen.getByLabelText('Judul'), '   ', { skipBlur: true });
    expect(screen.queryByText('Judul wajib diisi')).not.toBeOnTheScreen();
    await user.type(screen.getByLabelText('Judul'), ' ');
    expect(await screen.findByText('Judul wajib diisi')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeDisabled();
  });

  it('judul lebih dari 100 karakter ditolak', async () => {
    const { user } = await renderTasks(<NewTaskScreen />);
    await user.type(screen.getByLabelText('Judul'), 'a'.repeat(101));
    expect(await screen.findByText('Judul maksimal 100 karakter')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeDisabled();
  });

  it('Simpan: judul dirapikan, tombol loading, lalu kembali ke daftar', async () => {
    let finish!: (task: Task) => void;
    const create = jest
      .spyOn(api, 'createTask')
      .mockReturnValue(new Promise<Task>((resolve) => (finish = resolve)));
    const { user } = await renderTasks(<NewTaskScreen />);
    await user.type(screen.getByLabelText('Judul'), '  Beli sabun  ');
    await user.press(screen.getByRole('button', { name: 'Simpan' }));

    expect(create).toHaveBeenCalledWith('Beli sabun');
    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeDisabled();
    expect(router.back).not.toHaveBeenCalled();

    await act(async () => finish({ ...prd, id: 't9', title: 'Beli sabun' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('gagal: pesan di bawah layar, isi tetap', async () => {
    jest.spyOn(api, 'createTask').mockRejectedValue(new ApiError(0, 'NETWORK'));
    const { user } = await renderTasks(<NewTaskScreen />);
    await user.type(screen.getByLabelText('Judul'), 'Beli sabun');
    await user.press(screen.getByRole('button', { name: 'Simpan' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas gagal ditambahkan. Coba lagi.');
    expect(screen.getByLabelText('Judul')).toHaveDisplayValue('Beli sabun');
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeEnabled();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('Batal kembali tanpa menyimpan', async () => {
    const create = jest.spyOn(api, 'createTask');
    const { user } = await renderTasks(<NewTaskScreen />);
    await user.press(screen.getByRole('button', { name: 'Batal' }));
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('Ubah tugas', () => {
  it('judul lama terisi dan Simpan langsung aktif; simpan lalu kembali', async () => {
    jest.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    const update = jest.spyOn(api, 'updateTask').mockResolvedValue({ ...prd, title: 'Belajar PRD lagi' });
    const { user } = await renderTasks(<EditTaskScreen id="t2" />);

    expect(await screen.findByDisplayValue('Belajar PRD')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Ubah tugas' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeEnabled();

    await user.type(screen.getByLabelText('Judul'), ' lagi');
    await user.press(screen.getByRole('button', { name: 'Simpan' }));
    expect(update).toHaveBeenCalledWith('t2', { title: 'Belajar PRD lagi' });
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('gagal: pesan di bawah layar dan tetap di form', async () => {
    jest.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    jest.spyOn(api, 'updateTask').mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR'));
    const { user } = await renderTasks(<EditTaskScreen id="t2" />);
    await screen.findByDisplayValue('Belajar PRD');
    await user.press(screen.getByRole('button', { name: 'Simpan' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Perubahan gagal disimpan. Coba lagi.');
    expect(router.back).not.toHaveBeenCalled();
  });

  it('judul berubah di perangkat lain: ketikan user tidak ditimpa', async () => {
    const list = jest.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    const { user } = await renderTasks(<EditTaskScreen id="t2" />);
    await screen.findByDisplayValue('Belajar PRD');
    await user.type(screen.getByLabelText('Judul'), ' bab 2', { skipBlur: true });

    list.mockResolvedValue([{ ...prd, title: 'Judul dari HP lain' }]);
    await act(async () => lastSocket().serverEmit('task:updated', { taskId: 't2' }));
    expect(screen.getByLabelText('Judul')).toHaveDisplayValue('Belajar PRD bab 2');
  });

  it('dihapus di perangkat lain saat diubah: "Tugas sudah dihapus", lalu kembali ke daftar', async () => {
    jest.useFakeTimers();
    const list = jest.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    await renderTasks(<EditTaskScreen id="t2" />);
    await screen.findByDisplayValue('Belajar PRD');

    list.mockResolvedValue([]);
    await act(async () => lastSocket().serverEmit('task:deleted', { taskId: 't2' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Tugas sudah dihapus');
    expect(screen.queryByLabelText('Judul')).not.toBeOnTheScreen();

    await act(async () => jest.advanceTimersByTime(GONE_REDIRECT_MS));
    expect(router.dismissTo).toHaveBeenCalledWith('/tasks');
    jest.useRealTimers();
  });

  it('simpan dijawab TASK_NOT_FOUND: "Tugas sudah dihapus"', async () => {
    jest.spyOn(api, 'listTasks').mockResolvedValue([prd]);
    jest.spyOn(api, 'updateTask').mockRejectedValue(new ApiError(404, 'TASK_NOT_FOUND'));
    const { user } = await renderTasks(<EditTaskScreen id="t2" />);
    await screen.findByDisplayValue('Belajar PRD');
    await user.press(screen.getByRole('button', { name: 'Simpan' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tugas sudah dihapus');
    expect(router.back).not.toHaveBeenCalled();
  });
});

describe('Tambah tugas: Batal saat menyimpan', () => {
  it('layar sudah ditutup: jawaban API tidak menutup layar lagi, tugas tetap masuk daftar', async () => {
    jest.spyOn(api, 'listTasks').mockResolvedValue([]);
    let finish!: (task: Task) => void;
    jest.spyOn(api, 'createTask').mockReturnValue(new Promise<Task>((resolve) => (finish = resolve)));
    const { user, unmount } = await renderTasks(<NewTaskScreen />);
    await user.type(screen.getByLabelText('Judul'), 'Beli sabun');
    await user.press(screen.getByRole('button', { name: 'Simpan' }));
    await user.press(screen.getByRole('button', { name: 'Batal' }));
    expect(router.back).toHaveBeenCalledTimes(1);

    // Navigator sungguhan melepas layar sesudah Batal.
    await unmount();
    await act(async () => finish({ ...prd, id: 't9', title: 'Beli sabun' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
