import { act, render } from '@testing-library/react-native';
import { AppState, type AppStateStatus, Text } from 'react-native';
import { lastSocket, secureStore, sockets } from '@/test/render';
import * as apiModule from './api';
import { connectRealtime, REALTIME_RETRY_MS, useRealtime } from './realtime';

function signIn(accessToken = 'akses-1') {
  secureStore.set('accessToken', accessToken);
  secureStore.set('refreshToken', 'refresh-1');
}

describe('connectRealtime', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    signIn();
  });
  afterEach(() => jest.useRealTimers());

  it('hanya WebSocket, token di auth.token, dan tersambung -> ambil ulang', async () => {
    const onConnected = jest.fn();
    const onStatus = jest.fn();
    connectRealtime({ onConnected, onStatus });
    const socket = lastSocket();

    expect(socket.url).toBe(apiModule.API_URL);
    expect(socket.options).toMatchObject({ transports: ['websocket'] });
    expect(socket.options.withCredentials).toBeUndefined();
    expect(await socket.auth()).toEqual({ token: 'akses-1' });
    expect(socket.connectCalls).toBe(1);

    socket.serverConnect();
    expect(onConnected).toHaveBeenCalledTimes(1);
    expect(onStatus).toHaveBeenLastCalledWith('online');
  });

  it('event tugas diteruskan dengan taskId; isi yang salah diabaikan', () => {
    const onTaskEvent = jest.fn();
    connectRealtime({ onTaskEvent });
    const socket = lastSocket();
    socket.serverEmit('task:created', { taskId: 't1' });
    socket.serverEmit('task:deleted', { taskId: 't2' });
    socket.serverEmit('task:updated', { bukan: 'id' });
    socket.serverEmit('task:updated', null);
    expect(onTaskEvent.mock.calls).toEqual([
      ['task:created', 't1'],
      ['task:deleted', 't2'],
    ]);
  });

  it('ditolak (token habis): refresh lalu menyambung lagi dengan token baru', async () => {
    const refresh = jest.spyOn(apiModule, 'refreshSession').mockImplementation(async () => {
      signIn('akses-2');
      return 'ok';
    });
    const onStatus = jest.fn();
    connectRealtime({ onStatus });
    const socket = lastSocket();

    socket.serverReject();
    expect(onStatus).toHaveBeenLastCalledWith('reconnecting');
    await jest.advanceTimersByTimeAsync(0);

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(socket.connectCalls).toBe(2);
    // Simpanan di memori juga diperbarui oleh saveTokens; di sini cukup baca ulang dari penyimpanan.
    jest.requireActual<typeof import('./token-store')>('./token-store').resetTokenCache();
    expect(await socket.auth()).toEqual({ token: 'akses-2' });
  });

  it('diputus server saat token habis: refresh lalu menyambung lagi', async () => {
    const refresh = jest.spyOn(apiModule, 'refreshSession').mockResolvedValue('ok');
    connectRealtime({});
    const socket = lastSocket();
    socket.serverConnect();
    socket.serverDisconnect();
    await jest.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(socket.connectCalls).toBe(2);
  });

  it('jaringan putus: tidak refresh, Socket.IO menyambung sendiri', async () => {
    const refresh = jest.spyOn(apiModule, 'refreshSession');
    const onStatus = jest.fn();
    connectRealtime({ onStatus });
    const socket = lastSocket();
    socket.serverConnect();
    socket.networkDrop();
    await jest.advanceTimersByTimeAsync(REALTIME_RETRY_MS);
    expect(onStatus).toHaveBeenLastCalledWith('reconnecting');
    expect(refresh).not.toHaveBeenCalled();
  });

  it('refresh ditolak: berhenti dan sesi habis', async () => {
    jest.spyOn(apiModule, 'refreshSession').mockResolvedValue('expired');
    const onSessionExpired = jest.fn();
    connectRealtime({ onSessionExpired });
    const socket = lastSocket();
    socket.serverReject();
    await jest.advanceTimersByTimeAsync(0);
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    expect(socket.closed).toBe(true);
    expect(socket.connectCalls).toBe(1);
  });

  it('server tidak bisa dihubungi saat refresh: coba lagi setelah 5 detik', async () => {
    const refresh = jest.spyOn(apiModule, 'refreshSession').mockResolvedValueOnce('error').mockResolvedValueOnce('ok');
    connectRealtime({});
    const socket = lastSocket();
    socket.serverReject();
    await jest.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(REALTIME_RETRY_MS - 1);
    expect(refresh).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(socket.connectCalls).toBe(2);
  });

  it('tetap ditolak sesudah refresh: menunggu 5 detik sebelum refresh lagi', async () => {
    const refresh = jest.spyOn(apiModule, 'refreshSession').mockResolvedValue('ok');
    connectRealtime({});
    const socket = lastSocket();
    socket.serverReject();
    await jest.advanceTimersByTimeAsync(0);
    socket.serverReject();
    await jest.advanceTimersByTimeAsync(REALTIME_RETRY_MS - 1);
    expect(refresh).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('diputus oleh client: tidak ada refresh atau pesan lagi', async () => {
    const refresh = jest.spyOn(apiModule, 'refreshSession');
    const onStatus = jest.fn();
    const stop = connectRealtime({ onStatus });
    const socket = lastSocket();
    socket.serverConnect();
    onStatus.mockClear();
    stop();
    await jest.advanceTimersByTimeAsync(REALTIME_RETRY_MS);
    expect(socket.closed).toBe(true);
    expect(onStatus).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('useRealtime', () => {
  let appStateListener: ((state: AppStateStatus) => void) | undefined;

  beforeEach(() => {
    signIn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateListener = listener as (state: AppStateStatus) => void;
      return { remove: () => (appStateListener = undefined) } as ReturnType<typeof AppState.addEventListener>;
    });
  });

  function Probe({ onConnected }: { onConnected: () => void }) {
    const { status } = useRealtime({ onConnected });
    return <Text testID="status">{status}</Text>;
  }

  it('aplikasi ke background: koneksi diputus; dibuka lagi: koneksi baru yang mengambil ulang daftar', async () => {
    const onConnected = jest.fn();
    const screen = await render(<Probe onConnected={onConnected} />);
    const first = lastSocket();
    await act(async () => first.serverConnect());
    expect(screen.getByTestId('status')).toHaveTextContent('online');

    await act(async () => appStateListener?.('background'));
    expect(first.closed).toBe(true);
    expect(sockets).toHaveLength(1);

    // Kembali dari background: sambung ulang, lalu daftar diambil ulang begitu tersambung.
    await act(async () => appStateListener?.('active'));
    expect(sockets).toHaveLength(2);
    await act(async () => lastSocket().serverConnect());
    expect(onConnected).toHaveBeenCalledTimes(2);

    // Pindah singkat ke `inactive` (misalnya pusat notifikasi) tidak memutus koneksi.
    await act(async () => appStateListener?.('inactive'));
    await act(async () => appStateListener?.('active'));
    expect(sockets).toHaveLength(2);
    expect(lastSocket().closed).toBe(false);
  });

  it('layar ditutup: koneksi diputus dan AppState tidak didengar lagi', async () => {
    const screen = await render(<Probe onConnected={jest.fn()} />);
    await screen.unmount();
    expect(lastSocket().closed).toBe(true);
    expect(appStateListener).toBeUndefined();
  });
});
