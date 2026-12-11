import { lastSocket } from '@/test/socket';
import { REALTIME_RETRY_MS, type RealtimeHandlers, connectRealtime } from './realtime';

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const refreshCalls = (fetch: { mock: { calls: unknown[][] } }) =>
  fetch.mock.calls.filter(([url]) => String(url).endsWith('/v1/auth/refresh')).length;

function handlers() {
  return {
    onTaskEvent: vi.fn(),
    onConnected: vi.fn(),
    onStatus: vi.fn(),
    onSessionExpired: vi.fn(),
  } satisfies RealtimeHandlers;
}

describe('connectRealtime', () => {
  it('membuka koneksi WebSocket ke API dengan cookie, lalu memberi tahu saat tersambung', () => {
    const h = handlers();
    connectRealtime(h);
    const socket = lastSocket();

    expect(socket.url).toBe('http://localhost:3000');
    expect(socket.options).toMatchObject({ transports: ['websocket'], withCredentials: true, autoConnect: false });
    expect(socket.connectCalls).toBe(1);

    socket.serverConnect();
    expect(h.onStatus).toHaveBeenLastCalledWith('online');
    expect(h.onConnected).toHaveBeenCalledTimes(1);
  });

  it('meneruskan event tugas berisi taskId; isi yang salah diabaikan', () => {
    const h = handlers();
    connectRealtime(h);
    const socket = lastSocket();
    socket.serverConnect();

    socket.serverEmit('task:created', { taskId: 't1' });
    socket.serverEmit('task:updated', { taskId: 't2' });
    socket.serverEmit('task:deleted', { taskId: 't3' });
    socket.serverEmit('task:updated', null);
    socket.serverEmit('task:updated', { taskId: 5 });

    expect(h.onTaskEvent.mock.calls).toEqual([
      ['task:created', 't1'],
      ['task:updated', 't2'],
      ['task:deleted', 't3'],
    ]);
  });

  it('koneksi ditolak (token habis): refresh lalu menyambung lagi', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, {}));
    const h = handlers();
    connectRealtime(h);
    const socket = lastSocket();

    socket.serverReject();
    expect(h.onStatus).toHaveBeenLastCalledWith('reconnecting');
    await vi.waitFor(() => expect(socket.connectCalls).toBe(2));
    expect(refreshCalls(fetch)).toBe(1);

    socket.serverConnect();
    expect(h.onStatus).toHaveBeenLastCalledWith('online');
    expect(h.onConnected).toHaveBeenCalledTimes(1);
  });

  it('server memutus koneksi saat token habis: refresh, menyambung lagi, lalu ambil ulang data', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, {}));
    const h = handlers();
    connectRealtime(h);
    const socket = lastSocket();
    socket.serverConnect();

    socket.serverDisconnect();
    expect(h.onStatus).toHaveBeenLastCalledWith('reconnecting');
    await vi.waitFor(() => expect(socket.connectCalls).toBe(2));
    expect(refreshCalls(fetch)).toBe(1);

    socket.serverConnect();
    expect(h.onConnected).toHaveBeenCalledTimes(2);
  });

  it('refresh ditolak: sesi habis dan koneksi ditutup', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json(401, { statusCode: 401, code: 'UNAUTHORIZED', message: 'x', error: 'Unauthorized' }),
    );
    const h = handlers();
    connectRealtime(h);
    const socket = lastSocket();

    socket.serverReject();
    await vi.waitFor(() => expect(h.onSessionExpired).toHaveBeenCalledTimes(1));
    expect(socket.closed).toBe(true);
    expect(socket.connectCalls).toBe(1);
  });

  it('refresh tidak bisa dihubungi: dicoba lagi setelah jeda, tanpa keluar dari sesi', async () => {
    vi.useFakeTimers();
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue(json(200, {}));
    const h = handlers();
    connectRealtime(h);
    const socket = lastSocket();

    socket.serverReject();
    await vi.advanceTimersByTimeAsync(0);
    expect(refreshCalls(fetch)).toBe(1);
    expect(socket.connectCalls).toBe(1);

    await vi.advanceTimersByTimeAsync(REALTIME_RETRY_MS);
    expect(refreshCalls(fetch)).toBe(2);
    expect(socket.connectCalls).toBe(2);
    expect(h.onSessionExpired).not.toHaveBeenCalled();
  });

  it('tetap ditolak sesudah refresh: menunggu jeda sebelum mencoba lagi (tidak berputar terus)', async () => {
    vi.useFakeTimers();
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, {}));
    connectRealtime(handlers());
    const socket = lastSocket();

    socket.serverReject();
    await vi.advanceTimersByTimeAsync(0);
    expect(socket.connectCalls).toBe(2);

    socket.serverReject();
    await vi.advanceTimersByTimeAsync(REALTIME_RETRY_MS - 1);
    expect(refreshCalls(fetch)).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(refreshCalls(fetch)).toBe(2);
    expect(socket.connectCalls).toBe(3);
  });

  it('jaringan putus: menampilkan status menyambung, tanpa refresh (Socket.IO menyambung sendiri)', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    const h = handlers();
    connectRealtime(h);
    const socket = lastSocket();
    socket.serverConnect();

    socket.networkDrop();
    expect(h.onStatus).toHaveBeenLastCalledWith('reconnecting');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('diputus oleh client (Logout): koneksi ditutup dan event tidak diteruskan lagi', () => {
    const h = handlers();
    const stop = connectRealtime(h);
    const socket = lastSocket();
    socket.serverConnect();

    stop();
    expect(socket.closed).toBe(true);
    socket.serverEmit('task:created', { taskId: 't1' });
    expect(h.onTaskEvent).not.toHaveBeenCalled();
    expect(h.onStatus).toHaveBeenCalledTimes(1);
  });
});
