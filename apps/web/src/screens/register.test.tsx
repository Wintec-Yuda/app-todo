import { screen } from '@testing-library/react';
import { ApiError, api } from '@/lib/api';
import { renderScreen, router } from '@/test/render';
import { RegisterScreen } from './register';

function fields() {
  return {
    email: screen.getByLabelText('Email'),
    password: screen.getByLabelText('Password'),
    submit: screen.getByRole('button', { name: 'Daftar' }),
  };
}

describe('Register', () => {
  it('syarat password tampil sejak awal dan tombol nonaktif selama form belum lengkap', () => {
    renderScreen(<RegisterScreen />);
    expect(screen.getByText('Minimal 8 karakter')).toBeInTheDocument();
    expect(fields().submit).toBeDisabled();
  });

  it('error baru muncul setelah input ditinggalkan, lalu hilang begitu isinya benar', async () => {
    const { user } = renderScreen(<RegisterScreen />);
    const { email, password } = fields();

    await user.type(password, 'abc');
    expect(screen.queryByText('Password minimal 8 karakter')).not.toBeInTheDocument();

    await user.click(email);
    expect(screen.getByText('Password minimal 8 karakter')).toBeInTheDocument();
    expect(password).toHaveAttribute('aria-invalid', 'true');

    await user.type(password, 'defgh');
    expect(screen.queryByText('Password minimal 8 karakter')).not.toBeInTheDocument();
  });

  it('password dengan emoji ditolak', async () => {
    const { user } = renderScreen(<RegisterScreen />);
    const { email, password } = fields();
    await user.type(password, 'rahasia😀123');
    await user.click(email);
    expect(screen.getByText('Hanya huruf latin, angka, dan simbol keyboard')).toBeInTheDocument();
  });

  it('daftar berhasil: email dirapikan, lalu lanjut ke Verifikasi kode', async () => {
    const register = vi.spyOn(api, 'register').mockResolvedValue({ id: 'u1', email: 'yuda@contoh.com' });
    const { user } = renderScreen(<RegisterScreen />);
    const { email, password, submit } = fields();

    await user.type(email, '  Yuda@Contoh.com ');
    await user.type(password, 'rahasia123');
    expect(submit).toBeEnabled();
    await user.click(submit);

    expect(register).toHaveBeenCalledWith('yuda@contoh.com', 'rahasia123');
    expect(router.push).toHaveBeenCalledWith('/verify');
  });

  it('tombol nonaktif dengan loading selama mengirim', async () => {
    let finish: () => void = () => {};
    vi.spyOn(api, 'register').mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ id: 'u1', email: 'a@b.co' });
      }),
    );
    const { user } = renderScreen(<RegisterScreen />);
    await user.type(fields().email, 'a@b.co');
    await user.type(fields().password, 'rahasia123');
    await user.click(fields().submit);

    expect(fields().submit).toBeDisabled();
    expect(fields().submit).toHaveAttribute('aria-busy', 'true');
    finish();
  });

  it('email yang sudah terdaftar: pesan dari server tampil di atas tombol', async () => {
    vi.spyOn(api, 'register').mockRejectedValue(new ApiError(409, 'EMAIL_TAKEN'));
    const { user } = renderScreen(<RegisterScreen />);
    await user.type(fields().email, 'yuda@contoh.com');
    await user.type(fields().password, 'rahasia123');
    await user.click(fields().submit);

    expect(await screen.findByRole('alert')).toHaveTextContent('Email sudah terdaftar. Silakan masuk.');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('password bisa ditampilkan', async () => {
    const { user } = renderScreen(<RegisterScreen />);
    expect(fields().password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Tampilkan password' }));
    expect(fields().password).toHaveAttribute('type', 'text');
  });
});
