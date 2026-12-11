import { screen } from '@testing-library/react-native';
import { ApiError, api, SessionExpiredError } from '@/lib/api';
import { renderScreen, router } from '@/test/render';
import { TasksScreen } from './tasks';

describe('Daftar tugas (kerangka sesi 8)', () => {
  it('sesi aktif: judul tampil', async () => {
    const list = jest.spyOn(api, 'listTasks').mockResolvedValue([]);
    await renderScreen(<TasksScreen />);
    expect(await screen.findByRole('header', { name: 'Tugas saya' })).toBeOnTheScreen();
    expect(list).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('sesi habis: kembali ke Login', async () => {
    jest.spyOn(api, 'listTasks').mockRejectedValue(new SessionExpiredError());
    await renderScreen(<TasksScreen />);
    await screen.findByRole('header', { name: 'Tugas saya' });
    expect(router.replace).toHaveBeenCalledWith('/login');
  });

  it('gagal memuat: pesan dan Coba lagi', async () => {
    const list = jest
      .spyOn(api, 'listTasks')
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK'))
      .mockResolvedValueOnce([]);
    const { user } = await renderScreen(<TasksScreen />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Terjadi kesalahan. Coba lagi.');
    await user.press(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it('Pengaturan > Keluar: logout lalu ke Login', async () => {
    jest.spyOn(api, 'listTasks').mockResolvedValue([]);
    const logout = jest.spyOn(api, 'logout').mockResolvedValue(undefined);
    const { user } = await renderScreen(<TasksScreen />);

    await user.press(await screen.findByRole('button', { name: 'Pengaturan' }));
    await user.press(screen.getByRole('menuitem', { name: 'Keluar' }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith('/login');
  });
});
