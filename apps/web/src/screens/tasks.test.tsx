import { screen } from '@testing-library/react';
import { ApiError, SessionExpiredError, api } from '@/lib/api';
import { renderScreen, router } from '@/test/render';
import { TasksScreen } from './tasks';

describe('Daftar tugas (pemeriksaan sesi dan Logout)', () => {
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

    await user.click(await screen.findByRole('button', { name: 'Coba lagi' }));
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
