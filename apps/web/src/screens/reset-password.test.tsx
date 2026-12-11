import { screen } from '@testing-library/react';
import { ApiError, api } from '@/lib/api';
import { renderScreen, router } from '@/test/render';
import { ForgotPasswordScreen } from './forgot-password';
import { NewPasswordScreen } from './new-password';
import { ResetCodeScreen } from './reset-code';

describe('Lupa password', () => {
  it('mengirim kode lalu ke Kode reset', async () => {
    const forgot = vi.spyOn(api, 'forgotPassword').mockResolvedValue(undefined);
    const { user } = renderScreen(<ForgotPasswordScreen />);
    const submit = screen.getByRole('button', { name: 'Kirim kode' });
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText('Email'), 'Yuda@Contoh.com');
    await user.click(submit);

    expect(forgot).toHaveBeenCalledWith('yuda@contoh.com');
    expect(router.push).toHaveBeenCalledWith('/reset-code');
  });

  it('email tidak valid: pesan muncul setelah input ditinggalkan', async () => {
    const { user } = renderScreen(<ForgotPasswordScreen />);
    await user.type(screen.getByLabelText('Email'), 'yuda@');
    expect(screen.queryByText('Format email tidak valid')).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByText('Format email tidak valid')).toBeInTheDocument();
  });
});

describe('Kode reset', () => {
  it('tanpa email: kembali ke Lupa password', () => {
    renderScreen(<ResetCodeScreen />);
    expect(router.replace).toHaveBeenCalledWith('/forgot-password');
  });

  it('kode benar: lanjut ke Password baru', async () => {
    const verify = vi.spyOn(api, 'verifyResetCode').mockResolvedValue({ resetToken: 'token-1' });
    const { user } = renderScreen(<ResetCodeScreen />, { email: 'yuda@contoh.com' });
    await user.type(screen.getByLabelText('Kode'), '103827');
    await user.click(screen.getByRole('button', { name: 'Verifikasi' }));

    expect(verify).toHaveBeenCalledWith('yuda@contoh.com', '103827');
    expect(router.push).toHaveBeenCalledWith('/new-password');
  });
});

describe('Password baru', () => {
  it('tanpa resetToken: kembali ke Lupa password', () => {
    renderScreen(<NewPasswordScreen />);
    expect(router.replace).toHaveBeenCalledWith('/forgot-password');
  });

  it('password diganti lalu ke Login', async () => {
    const reset = vi.spyOn(api, 'resetPassword').mockResolvedValue(undefined);
    const { user } = renderScreen(<NewPasswordScreen />, { resetToken: 'token-1' });
    await user.type(screen.getByLabelText('Password baru'), 'passwordBaru1');
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(reset).toHaveBeenCalledWith('token-1', 'passwordBaru1');
    expect(router.replace).toHaveBeenCalledWith('/login');
  });

  it('resetToken habis: pesan meminta kode baru', async () => {
    vi.spyOn(api, 'resetPassword').mockRejectedValue(new ApiError(400, 'INVALID_CODE'));
    const { user } = renderScreen(<NewPasswordScreen />, { resetToken: 'token-1' });
    await user.type(screen.getByLabelText('Password baru'), 'passwordBaru1');
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Minta kode baru');
    expect(router.replace).not.toHaveBeenCalledWith('/login');
  });
});
