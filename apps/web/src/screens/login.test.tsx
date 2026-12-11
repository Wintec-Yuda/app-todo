import { screen } from '@testing-library/react';
import { ApiError, api } from '@/lib/api';
import { renderScreen, router } from '@/test/render';
import { LoginScreen } from './login';

async function fillAndSubmit(user: ReturnType<typeof renderScreen>['user']) {
  await user.type(screen.getByLabelText('Email'), 'yuda@contoh.com');
  await user.type(screen.getByLabelText('Password'), 'rahasia123');
  await user.click(screen.getByRole('button', { name: 'Masuk' }));
}

describe('Login', () => {
  it('berhasil masuk lalu ke daftar tugas', async () => {
    const login = vi.spyOn(api, 'login').mockResolvedValue({ user: { id: 'u1', email: 'yuda@contoh.com' } });
    const { user } = renderScreen(<LoginScreen />);
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeDisabled();

    await fillAndSubmit(user);

    expect(login).toHaveBeenCalledWith('yuda@contoh.com', 'rahasia123');
    expect(router.replace).toHaveBeenCalledWith('/tasks');
  });

  it('email atau password salah: pesan tampil dan tetap di Login', async () => {
    vi.spyOn(api, 'login').mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS'));
    const { user } = renderScreen(<LoginScreen />);
    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Email atau password salah.');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('akun belum diverifikasi: dibawa ke Verifikasi kode', async () => {
    vi.spyOn(api, 'login').mockRejectedValue(new ApiError(403, 'EMAIL_NOT_VERIFIED'));
    const { user } = renderScreen(<LoginScreen />);
    await fillAndSubmit(user);

    expect(router.push).toHaveBeenCalledWith('/verify');
  });

  it('server tidak bisa dihubungi: pesan koneksi', async () => {
    vi.spyOn(api, 'login').mockRejectedValue(new ApiError(0, 'NETWORK'));
    const { user } = renderScreen(<LoginScreen />);
    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Tidak bisa terhubung ke server');
  });

  it('sesudah password diganti, pesan berhasil tampil', () => {
    renderScreen(<LoginScreen />, { passwordChanged: true });
    expect(screen.getByRole('status')).toHaveTextContent('Password sudah diganti');
  });

  it('ada link ke Lupa password dan Register', () => {
    renderScreen(<LoginScreen />);
    expect(screen.getByRole('link', { name: 'Lupa password?' })).toHaveAttribute('href', '/forgot-password');
    expect(screen.getByRole('link', { name: 'Daftar' })).toHaveAttribute('href', '/register');
  });
});
