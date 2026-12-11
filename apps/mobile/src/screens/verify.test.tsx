import { act, screen } from '@testing-library/react-native';
import { ApiError, api } from '@/lib/api';
import { flowSpy, renderScreen, router } from '@/test/render';
import { VerifyScreen } from './verify';

const flow = { email: 'yuda@contoh.com', password: 'rahasia123' };

describe('Verifikasi kode', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('kode benar: masuk ke daftar tugas dan data alur dikosongkan', async () => {
    const verify = jest.spyOn(api, 'verifyEmail').mockResolvedValue({ user: { id: 'u1', email: flow.email } });
    const { user } = await renderScreen(<VerifyScreen />, flow);
    expect(screen.getByText('Kode 6 angka sudah dikirim ke yuda@contoh.com.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Verifikasi' })).toBeDisabled();

    await user.type(screen.getByLabelText('Kode'), '482915');
    await user.press(screen.getByRole('button', { name: 'Verifikasi' }));

    expect(verify).toHaveBeenCalledWith('yuda@contoh.com', '482915', 'rahasia123');
    expect(router.replace).toHaveBeenCalledWith('/tasks');
    expect(flowSpy.current).toEqual({});
  });

  it('hanya angka yang masuk, maksimal 6', async () => {
    const { user } = await renderScreen(<VerifyScreen />, flow);
    await user.type(screen.getByLabelText('Kode'), '12a3', { skipBlur: true });
    expect(screen.getByLabelText('Kode')).toHaveDisplayValue('123');
  });

  it('kode kurang dari 6 angka: pesan setelah ditinggalkan', async () => {
    const { user } = await renderScreen(<VerifyScreen />, flow);
    await user.type(screen.getByLabelText('Kode'), '123');
    expect(await screen.findByText('Kode harus 6 angka')).toBeOnTheScreen();
  });

  it('kode salah: pesan dan tetap di layar', async () => {
    jest.spyOn(api, 'verifyEmail').mockRejectedValue(new ApiError(400, 'INVALID_CODE'));
    const { user } = await renderScreen(<VerifyScreen />, flow);
    await user.type(screen.getByLabelText('Kode'), '000000');
    await user.press(screen.getByRole('button', { name: 'Verifikasi' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Kode salah atau sudah kedaluwarsa.');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('password berbeda dengan register terakhir: pesan khusus', async () => {
    jest.spyOn(api, 'verifyEmail').mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS'));
    const { user } = await renderScreen(<VerifyScreen />, flow);
    await user.type(screen.getByLabelText('Kode'), '482915');
    await user.press(screen.getByRole('button', { name: 'Verifikasi' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Password tidak sama/);
  });

  it('kirim ulang baru muncul setelah 60 detik, lalu hitung mundur lagi', async () => {
    jest.useFakeTimers();
    const resend = jest.spyOn(api, 'resendCode').mockResolvedValue(undefined);
    const { user } = await renderScreen(<VerifyScreen />, flow);
    expect(screen.getByText('Kirim ulang dalam 1:00')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Kirim ulang kode' })).not.toBeOnTheScreen();

    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    await user.press(screen.getByRole('button', { name: 'Kirim ulang kode' }));

    expect(resend).toHaveBeenCalledWith('yuda@contoh.com');
    expect(await screen.findByText('Kode baru sudah dikirim.')).toBeOnTheScreen();
    expect(screen.getByText('Kirim ulang dalam 1:00')).toBeOnTheScreen();
  });

  it('Ganti email kembali ke Register', async () => {
    const { user } = await renderScreen(<VerifyScreen />, flow);
    await user.press(screen.getByRole('link', { name: 'Ganti email' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/register');
  });

  it('tanpa email dan password (aplikasi dibuka ulang): kembali ke Register', async () => {
    await renderScreen(<VerifyScreen />);
    expect(screen.getByTestId('redirect')).toHaveTextContent('/register');
  });
});
