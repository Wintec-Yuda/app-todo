import { screen } from '@testing-library/react-native';
import { ApiError, api } from '@/lib/api';
import { flowSpy, renderScreen, router } from '@/test/render';
import { RegisterScreen } from './register';

describe('Register', () => {
  it('berhasil daftar lalu ke Verifikasi kode dengan email dan password', async () => {
    const register = jest.spyOn(api, 'register').mockResolvedValue({ id: 'u1', email: 'yuda@contoh.com' });
    const { user } = await renderScreen(<RegisterScreen />);
    expect(screen.getByText('Minimal 8 karakter')).toBeOnTheScreen();

    await user.type(screen.getByLabelText('Email'), 'yuda@contoh.com');
    await user.type(screen.getByLabelText('Password'), 'rahasia123');
    await user.press(screen.getByRole('button', { name: 'Daftar' }));

    expect(register).toHaveBeenCalledWith('yuda@contoh.com', 'rahasia123');
    expect(router.push).toHaveBeenCalledWith('/verify');
    expect(flowSpy.current).toEqual({ email: 'yuda@contoh.com', password: 'rahasia123' });
  });

  it.each([
    ['1234567', 'Password minimal 8 karakter'],
    ['a'.repeat(73), 'Password maksimal 72 karakter'],
    ['rahasia🙂123', 'Hanya huruf latin, angka, dan simbol keyboard'],
    ['kataSandiя123', 'Hanya huruf latin, angka, dan simbol keyboard'],
  ])('password %j ditolak setelah ditinggalkan', async (password, message) => {
    const { user } = await renderScreen(<RegisterScreen />);
    await user.type(screen.getByLabelText('Email'), 'yuda@contoh.com');
    await user.type(screen.getByLabelText('Password'), password);

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.queryByText('Minimal 8 karakter')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Daftar' })).toBeDisabled();
  });

  it('pesan hilang begitu password diperbaiki', async () => {
    const { user } = await renderScreen(<RegisterScreen />);
    await user.type(screen.getByLabelText('Password'), '12345');
    expect(await screen.findByText('Password minimal 8 karakter')).toBeOnTheScreen();
    await user.type(screen.getByLabelText('Password'), '678', { skipBlur: true });
    expect(screen.queryByText('Password minimal 8 karakter')).not.toBeOnTheScreen();
  });

  it('email sudah terdaftar: pesan di atas tombol', async () => {
    jest.spyOn(api, 'register').mockRejectedValue(new ApiError(409, 'EMAIL_TAKEN'));
    const { user } = await renderScreen(<RegisterScreen />);
    await user.type(screen.getByLabelText('Email'), 'yuda@contoh.com');
    await user.type(screen.getByLabelText('Password'), 'rahasia123');
    await user.press(screen.getByRole('button', { name: 'Daftar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email sudah terdaftar. Silakan masuk.');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('terlalu banyak percobaan: pesan tunggu', async () => {
    jest.spyOn(api, 'register').mockRejectedValue(new ApiError(429, 'TOO_MANY_REQUESTS'));
    const { user } = await renderScreen(<RegisterScreen />);
    await user.type(screen.getByLabelText('Email'), 'yuda@contoh.com');
    await user.type(screen.getByLabelText('Password'), 'rahasia123');
    await user.press(screen.getByRole('button', { name: 'Daftar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Terlalu banyak percobaan/);
  });

  it('Ganti email: email terakhir sudah terisi', async () => {
    await renderScreen(<RegisterScreen />, { email: 'lama@contoh.com', password: 'rahasia123' });
    expect(screen.getByLabelText('Email')).toHaveDisplayValue('lama@contoh.com');
    expect(screen.getByLabelText('Password')).toHaveDisplayValue('');
  });

  it('link Masuk kembali ke Login', async () => {
    const { user } = await renderScreen(<RegisterScreen />);
    await user.press(screen.getByRole('link', { name: 'Masuk' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/login');
  });
});
