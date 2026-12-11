import { secureStore } from '@/test/secure-store';
import { ApiError, api, hasStoredSession, SessionExpiredError } from './api';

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
