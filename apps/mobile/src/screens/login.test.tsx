import { screen } from '@testing-library/react-native';
import { ApiError, api } from '@/lib/api';
import { flowSpy, renderScreen, router } from '@/test/render';
import { LoginScreen } from './login';

async function fillAndSubmit(user: Awaited<ReturnType<typeof renderScreen>>['user']) {
  await user.type(screen.getByLabelText('Email'), 'Yuda@Contoh.com ');
  await user.type(screen.getByLabelText('Password'), 'rahasia123');
  await user.press(screen.getByRole('button', { name: 'Masuk' }));
}

describe('Login', () => {
  it('berhasil masuk lalu ke daftar tugas; email dirapikan', async () => {
    const login = jest.spyOn(api, 'login').mockResolvedValue({ user: { id: 'u1', email: 'yuda@contoh.com' } });
    const { user } = await renderScreen(<LoginScreen />);
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeDisabled();

    await fillAndSubmit(user);

    expect(login).toHaveBeenCalledWith('yuda@contoh.com', 'rahasia123');
    expect(router.replace).toHaveBeenCalledWith('/tasks');
  });

  it('email salah: pesan muncul setelah input ditinggalkan dan tombol nonaktif', async () => {
    const { user } = await renderScreen(<LoginScreen />);
    await user.type(screen.getByLabelText('Email'), 'bukan-email');
    expect(await screen.findByText('Format email tidak valid')).toBeOnTheScreen();
    await user.type(screen.getByLabelText('Password'), 'rahasia123');
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeDisabled();
  });

  it('belum ada pesan error saat baru mengetik', async () => {
    const { user } = await renderScreen(<LoginScreen />);
    await user.type(screen.getByLabelText('Email'), 'bukan', { skipBlur: true });
    expect(screen.queryByText('Format email tidak valid')).not.toBeOnTheScreen();
  });

  it('email atau password salah: pesan tampil dan tetap di Login', async () => {
    jest.spyOn(api, 'login').mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS'));
    const { user } = await renderScreen(<LoginScreen />);
    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Email atau password salah.');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('akun belum diverifikasi: dibawa ke Verifikasi kode dengan email dan password', async () => {
    jest.spyOn(api, 'login').mockRejectedValue(new ApiError(403, 'EMAIL_NOT_VERIFIED'));
    const { user } = await renderScreen(<LoginScreen />);
    await fillAndSubmit(user);

    expect(router.push).toHaveBeenCalledWith('/verify');
    expect(flowSpy.current).toEqual({ email: 'yuda@contoh.com', password: 'rahasia123' });
  });

  it('server tidak bisa dihubungi: pesan koneksi', async () => {
    jest.spyOn(api, 'login').mockRejectedValue(new ApiError(0, 'NETWORK'));
    const { user } = await renderScreen(<LoginScreen />);
    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(/Tidak bisa terhubung ke server/);
  });

  it('tombol nonaktif dan berputar selama mengirim', async () => {
    let finish: () => void = () => {};
    jest.spyOn(api, 'login').mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ user: { id: 'u1', email: 'yuda@contoh.com' } });
      }),
    );
    const { user } = await renderScreen(<LoginScreen />);
    await fillAndSubmit(user);

    const button = screen.getByRole('button', { name: 'Masuk' });
    expect(button).toBeDisabled();
    expect(button).toBeBusy();
    finish();
    await screen.findByRole('button', { name: 'Masuk', busy: false });
  });

  it('sesudah password diganti, pesan berhasil tampil sekali', async () => {
    await renderScreen(<LoginScreen />, { passwordChanged: true });
    expect(await screen.findByText(/Password sudah diganti/)).toBeOnTheScreen();
    expect(flowSpy.current).toEqual({});
  });

  it('link ke Lupa password dan Register', async () => {
    const { user } = await renderScreen(<LoginScreen />);
    await user.press(screen.getByRole('link', { name: 'Lupa password?' }));
    expect(router.push).toHaveBeenCalledWith('/forgot-password');
    await user.press(screen.getByRole('link', { name: 'Daftar' }));
    expect(router.push).toHaveBeenCalledWith('/register');
  });

  it('password bisa ditampilkan', async () => {
    const { user } = await renderScreen(<LoginScreen />);
    expect(screen.getByLabelText('Password')).toHaveProp('secureTextEntry', true);
    await user.press(screen.getByRole('button', { name: 'Tampilkan password' }));
    expect(screen.getByLabelText('Password')).toHaveProp('secureTextEntry', false);
    expect(screen.getByRole('button', { name: 'Sembunyikan password' })).toBeOnTheScreen();
  });
});
