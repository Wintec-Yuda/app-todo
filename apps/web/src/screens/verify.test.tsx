import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError, api } from '@/lib/api';
import { renderScreen, router } from '@/test/render';
import { VerifyScreen } from './verify';

const flow = { email: 'yuda@contoh.com', password: 'rahasia123' };

describe('Verifikasi kode', () => {
  it('tanpa email dan password (halaman dimuat ulang): kembali ke Register', () => {
    renderScreen(<VerifyScreen />);
    expect(router.replace).toHaveBeenCalledWith('/register');
  });

  it('menampilkan email tujuan dan hanya menerima angka', async () => {
    const { user } = renderScreen(<VerifyScreen />, flow);
    expect(screen.getByText('Kode 6 angka sudah dikirim ke yuda@contoh.com.')).toBeInTheDocument();

    const code = screen.getByLabelText('Kode');
    await user.type(code, '48a29b15');
    expect(code).toHaveValue('482915');
  });

  it('kode benar: mengirim email, kode, dan password, lalu ke daftar tugas', async () => {
    const verify = vi.spyOn(api, 'verifyEmail').mockResolvedValue({ user: { id: 'u1', email: flow.email } });
    const { user } = renderScreen(<VerifyScreen />, flow);
    const submit = screen.getByRole('button', { name: 'Verifikasi' });

    await user.type(screen.getByLabelText('Kode'), '48291');
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText('Kode'), '5');
    await user.click(submit);

    expect(verify).toHaveBeenCalledWith(flow.email, '482915', flow.password);
    expect(router.replace).toHaveBeenCalledWith('/tasks');
  });

  it('kode salah: pesan tampil', async () => {
    vi.spyOn(api, 'verifyEmail').mockRejectedValue(new ApiError(400, 'INVALID_CODE'));
    const { user } = renderScreen(<VerifyScreen />, flow);
    await user.type(screen.getByLabelText('Kode'), '000000');
    await user.click(screen.getByRole('button', { name: 'Verifikasi' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Kode salah atau sudah kedaluwarsa.');
  });

  it('kirim ulang baru bisa setelah 60 detik, lalu hitung mundur mulai lagi', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const resend = vi.spyOn(api, 'resendCode').mockResolvedValue(undefined);
    renderScreen(<VerifyScreen />, flow);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    expect(screen.getByText('Kirim ulang dalam 1:00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kirim ulang kode' })).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(18_000));
    expect(screen.getByText('Kirim ulang dalam 0:42')).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(42_000));
    await user.click(screen.getByRole('button', { name: 'Kirim ulang kode' }));

    expect(resend).toHaveBeenCalledWith(flow.email);
    expect(await screen.findByText('Kode baru sudah dikirim.')).toBeInTheDocument();
    expect(screen.getByText('Kirim ulang dalam 1:00')).toBeInTheDocument();
  });

  it('link Ganti email kembali ke Register', () => {
    renderScreen(<VerifyScreen />, flow);
    expect(screen.getByRole('link', { name: 'Ganti email' })).toHaveAttribute('href', '/register');
  });
});
