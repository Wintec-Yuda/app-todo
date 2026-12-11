import { screen } from '@testing-library/react-native';
import { renderScreen, secureStore } from '@/test/render';
import { StartScreen } from './start';

describe('Membuka aplikasi', () => {
  it('tidak ada sesi: ke Login', async () => {
    await renderScreen(<StartScreen />);
    expect(await screen.findByTestId('redirect')).toHaveTextContent('/login');
  });

  it('ada sesi tersimpan: langsung ke Daftar tugas', async () => {
    secureStore.set('accessToken', 'a');
    secureStore.set('refreshToken', 'r');
    await renderScreen(<StartScreen />);
    expect(await screen.findByTestId('redirect')).toHaveTextContent('/tasks');
  });
});
