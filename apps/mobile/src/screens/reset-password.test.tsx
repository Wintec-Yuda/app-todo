import { screen } from '@testing-library/react-native';
import { ApiError, api } from '@/lib/api';
import { flowSpy, renderScreen, router } from '@/test/render';
import { ForgotPasswordScreen } from './forgot-password';
import { NewPasswordScreen } from './new-password';
import { ResetCodeScreen } from './reset-code';

describe('Lupa password', () => {
  it('kirim kode lalu ke Kode reset dengan email', async () => {
    const forgot = jest.spyOn(api, 'forgotPassword').mockResolvedValue(undefined);
    const { user } = await renderScreen(<ForgotPasswordScreen />);
    expect(screen.getByRole('button', { name: 'Kirim kode' })).toBeDisabled();

    await user.type(screen.getByLabelText('Email'), 'yuda@contoh.com');
    await user.press(screen.getByRole('button', { name: 'Kirim kode' }));

    expect(forgot).toHaveBeenCalledWith('yuda@contoh.com');
    expect(router.push).toHaveBeenCalledWith('/reset-code');
    expect(flowSpy.current).toEqual({ email: 'yuda@contoh.com' });
  });

  it('Kembali ke Masuk', async () => {
    const { user } = await renderScreen(<ForgotPasswordScreen />);
    await user.press(screen.getByRole('link', { name: 'Kembali ke Masuk' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/login');
  });
});

describe('Kode reset', () => {
  it('kode benar: resetToken dibawa ke Password baru', async () => {
    const verify = jest.spyOn(api, 'verifyResetCode').mockResolvedValue({ resetToken: 'tok' });
    const { user } = await renderScreen(<ResetCodeScreen />, { email: 'yuda@contoh.com' });
    expect(screen.getByText('Kalau email terdaftar, kode 6 angka sudah dikirim.')).toBeOnTheScreen();

    await user.type(screen.getByLabelText('Kode'), '103842');
    await user.press(screen.getByRole('button', { name: 'Verifikasi' }));

    expect(verify).toHaveBeenCalledWith('yuda@contoh.com', '103842');
    expect(router.push).toHaveBeenCalledWith('/new-password');
    expect(flowSpy.current).toEqual({ resetToken: 'tok' });
  });

  it('tanpa email: kembali ke Lupa password', async () => {
    await renderScreen(<ResetCodeScreen />);
    expect(screen.getByTestId('redirect')).toHaveTextContent('/forgot-password');
  });
});

describe('Password baru', () => {
  it('simpan lalu kembali ke Login dengan pesan', async () => {
    const reset = jest.spyOn(api, 'resetPassword').mockResolvedValue(undefined);
    const { user } = await renderScreen(<NewPasswordScreen />, { resetToken: 'tok' });
    expect(screen.getByText('Minimal 8 karakter')).toBeOnTheScreen();

    await user.type(screen.getByLabelText('Password baru'), 'passwordBaru1');
    await user.press(screen.getByRole('button', { name: 'Simpan' }));

    expect(reset).toHaveBeenCalledWith('tok', 'passwordBaru1');
    expect(router.dismissTo).toHaveBeenCalledWith('/login');
    expect(flowSpy.current).toEqual({ passwordChanged: true });
  });

  it('resetToken habis: pesan minta kode baru', async () => {
    jest.spyOn(api, 'resetPassword').mockRejectedValue(new ApiError(400, 'INVALID_CODE'));
    const { user } = await renderScreen(<NewPasswordScreen />, { resetToken: 'tok' });
    await user.type(screen.getByLabelText('Password baru'), 'passwordBaru1');
    await user.press(screen.getByRole('button', { name: 'Simpan' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Minta kode baru/);
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('password terlalu pendek: tombol nonaktif', async () => {
    const { user } = await renderScreen(<NewPasswordScreen />, { resetToken: 'tok' });
    await user.type(screen.getByLabelText('Password baru'), 'pendek');
    expect(await screen.findByText('Password minimal 8 karakter')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeDisabled();
  });

  it('tanpa resetToken: kembali ke Lupa password', async () => {
    await renderScreen(<NewPasswordScreen />);
    expect(screen.getByTestId('redirect')).toHaveTextContent('/forgot-password');
  });
});
