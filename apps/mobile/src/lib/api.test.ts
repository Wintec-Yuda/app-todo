import { secureStore } from '@/test/secure-store';
import { ApiError, api, hasStoredSession, isTaskGone, SessionExpiredError, sortTasks, type Task } from './api';

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
globalThis.fetch = fetchMock as unknown as typeof fetch;

function sent(call: number) {
  const [url, init] = fetchMock.mock.calls[call]!;
  return {
    url,
    method: init.method,
    headers: init.headers as Record<string, string>,
    body: init.body ? JSON.parse(String(init.body)) : undefined,
  };
}

function storeTokens(accessToken = 'akses-1', refreshToken = 'refresh-1') {
  secureStore.set('accessToken', accessToken);
  secureStore.set('refreshToken', refreshToken);
}

describe('klien API mobile', () => {
  beforeEach(() => fetchMock.mockReset());

  it('login mengirim X-Client: mobile lalu menyimpan token di SecureStore', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, { accessToken: 'a', refreshToken: 'r', user: { id: 'u1', email: 'yuda@contoh.com' } }),
    );

    await expect(api.login('yuda@contoh.com', 'rahasia123')).resolves.toEqual({
      user: { id: 'u1', email: 'yuda@contoh.com' },
    });

    const request = sent(0);
    expect(request.url).toBe('http://localhost:3000/v1/auth/login');
    expect(request.headers).toMatchObject({ 'X-Client': 'mobile', 'Accept-Language': 'id' });
    expect(request.headers.Authorization).toBeUndefined();
    expect(secureStore.get('accessToken')).toBe('a');
    expect(secureStore.get('refreshToken')).toBe('r');
    await expect(hasStoredSession()).resolves.toBe(true);
  });

  it('verifikasi email juga menyimpan token (langsung masuk)', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { accessToken: 'a', refreshToken: 'r', user: { id: 'u1', email: 'e' } }));
    await api.verifyEmail('yuda@contoh.com', '123456', 'rahasia123');
    expect(sent(0).body).toEqual({ email: 'yuda@contoh.com', code: '123456', password: 'rahasia123' });
    expect(secureStore.get('refreshToken')).toBe('r');
  });

  it('error API diubah menjadi ApiError dengan code', async () => {
    fetchMock.mockResolvedValueOnce(json(403, { statusCode: 403, code: 'EMAIL_NOT_VERIFIED' }));
    await expect(api.login('a@b.co', 'x')).rejects.toEqual(new ApiError(403, 'EMAIL_NOT_VERIFIED'));
    expect(secureStore.size).toBe(0);
  });

  it('server tidak bisa dihubungi: NETWORK', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(api.register('a@b.co', 'rahasia123')).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
  });

  it('request bertoken memakai Authorization: Bearer', async () => {
    storeTokens();
    fetchMock.mockResolvedValueOnce(json(200, []));
    await expect(api.listTasks()).resolves.toEqual([]);
    expect(sent(0).headers.Authorization).toBe('Bearer akses-1');
  });

  it('access token habis: refresh sekali dengan refresh token di body, lalu request diulang', async () => {
    storeTokens();
    fetchMock
      .mockResolvedValueOnce(json(401, { code: 'UNAUTHORIZED' }))
      .mockResolvedValueOnce(json(200, { accessToken: 'akses-2', refreshToken: 'refresh-2' }))
      .mockResolvedValueOnce(json(200, []));

    await expect(api.listTasks()).resolves.toEqual([]);

    expect(sent(1).url).toBe('http://localhost:3000/v1/auth/refresh');
    expect(sent(1).body).toEqual({ refreshToken: 'refresh-1' });
    expect(sent(2).headers.Authorization).toBe('Bearer akses-2');
    expect(secureStore.get('refreshToken')).toBe('refresh-2');
  });

  it('dua request yang mendapat 401 bersamaan memakai satu refresh', async () => {
    storeTokens();
    fetchMock.mockImplementation(async (url, init) => {
      const auth = (init.headers as Record<string, string>).Authorization;
      if (url.endsWith('/auth/refresh')) return json(200, { accessToken: 'akses-2', refreshToken: 'refresh-2' });
      return auth === 'Bearer akses-2' ? json(200, []) : json(401, { code: 'UNAUTHORIZED' });
    });

    await Promise.all([api.listTasks(), api.listTasks()]);

    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('refresh ditolak: token dihapus dan SessionExpiredError', async () => {
    storeTokens();
    fetchMock
      .mockResolvedValueOnce(json(401, { code: 'UNAUTHORIZED' }))
      .mockResolvedValueOnce(json(401, { code: 'UNAUTHORIZED' }));

    await expect(api.listTasks()).rejects.toBeInstanceOf(SessionExpiredError);
    expect(secureStore.size).toBe(0);
    await expect(hasStoredSession()).resolves.toBe(false);
  });

  it('refresh gagal karena jaringan: token tetap disimpan, error NETWORK', async () => {
    storeTokens();
    fetchMock
      .mockResolvedValueOnce(json(401, { code: 'UNAUTHORIZED' }))
      .mockRejectedValueOnce(new TypeError('offline'));

    await expect(api.listTasks()).rejects.toMatchObject({ code: 'NETWORK' });
    expect(secureStore.get('refreshToken')).toBe('refresh-1');
  });

  it('tanpa token tersimpan: langsung SessionExpiredError tanpa memanggil API', async () => {
    await expect(api.listTasks()).rejects.toBeInstanceOf(SessionExpiredError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('logout mengirim refresh token di body lalu menghapus token', async () => {
    storeTokens();
    fetchMock.mockResolvedValueOnce(json(204));
    await api.logout();
    expect(sent(0).url).toBe('http://localhost:3000/v1/auth/logout');
    expect(sent(0).body).toEqual({ refreshToken: 'refresh-1' });
    expect(sent(0).headers['X-Client']).toBe('mobile');
    expect(secureStore.size).toBe(0);
  });

  it('logout tetap menghapus token di perangkat walau API tidak bisa dihubungi', async () => {
    storeTokens();
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    await api.logout();
    expect(secureStore.size).toBe(0);
  });
});

describe('klien API mobile: tugas', () => {
  const base: Task = {
    id: 't1',
    title: 'Belajar PRD',
    done: false,
    photoUrl: null,
    createdAt: '2026-12-11T05:00:00.000Z',
    updatedAt: '2026-12-11T05:00:00.000Z',
  };

  beforeEach(() => {
    fetchMock.mockReset();
    storeTokens();
  });

  it('tambah, ubah, dan hapus memakai endpoint dan body dari docs/api.md', async () => {
    fetchMock
      .mockResolvedValueOnce(json(201, base))
      .mockResolvedValueOnce(json(200, { ...base, done: true }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(api.createTask('Belajar PRD')).resolves.toEqual(base);
    await expect(api.updateTask('t1', { done: true })).resolves.toMatchObject({ done: true });
    await expect(api.deleteTask('t1')).resolves.toBeUndefined();

    expect(sent(0)).toMatchObject({ url: 'http://localhost:3000/v1/tasks', method: 'POST', body: { title: 'Belajar PRD' } });
    expect(sent(1)).toMatchObject({ url: 'http://localhost:3000/v1/tasks/t1', method: 'PATCH', body: { done: true } });
    expect(sent(2)).toMatchObject({ url: 'http://localhost:3000/v1/tasks/t1', method: 'DELETE', body: undefined });
    for (const call of [0, 1, 2]) expect(sent(call).headers.Authorization).toBe('Bearer akses-1');
  });

  it('id dikodekan di URL', async () => {
    fetchMock.mockResolvedValueOnce(json(404, { code: 'TASK_NOT_FOUND' }));
    const error = await api.deleteTask('../auth/logout').catch((e: unknown) => e);
    expect(sent(0).url).toBe('http://localhost:3000/v1/tasks/..%2Fauth%2Flogout');
    expect(isTaskGone(error)).toBe(true);
    expect(isTaskGone(new ApiError(404, 'NOT_FOUND'))).toBe(false);
  });

  it('sortTasks: belum selesai di atas, lalu terbaru, lalu id', () => {
    const a = { ...base, id: 'a', createdAt: '2026-12-11T05:00:00.000Z' };
    const b = { ...base, id: 'b', createdAt: '2026-12-11T06:00:00.000Z' };
    const c = { ...base, id: 'c', createdAt: '2026-12-11T06:00:00.000Z' };
    const d = { ...base, id: 'd', done: true, createdAt: '2026-12-11T09:00:00.000Z' };
    expect(sortTasks([d, a, c, b]).map((x) => x.id)).toEqual(['b', 'c', 'a', 'd']);
  });
});
