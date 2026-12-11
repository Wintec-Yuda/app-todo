import { ApiError, SessionExpiredError, type Task, api, errorKey, isTaskGone, sortTasks } from './api';

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const unauthorized = () => json(401, { statusCode: 401, code: 'UNAUTHORIZED', message: 'x', error: 'Unauthorized' });

describe('klien API', () => {
  it('memakai cookie (credentials include) dan mengirim JSON', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { user: { id: 'u1', email: 'a@b.co' } }));
    await api.login('a@b.co', 'rahasia123');

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('http://localhost:3000/v1/auth/login');
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: '{"email":"a@b.co","password":"rahasia123"}' });
  });

  it('error API dibaca dari `code`', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json(409, { statusCode: 409, code: 'EMAIL_TAKEN', message: 'x', error: 'Conflict' }),
    );
    await expect(api.register('a@b.co', 'rahasia123')).rejects.toMatchObject({ status: 409, code: 'EMAIL_TAKEN' });
  });

  it('server tidak bisa dihubungi menjadi NETWORK', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(api.forgotPassword('a@b.co')).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('401: refresh sekali, lalu request diulang', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(json(200, {}))
      .mockResolvedValueOnce(json(200, []));

    await expect(api.listTasks()).resolves.toEqual([]);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      'http://localhost:3000/v1/tasks',
      'http://localhost:3000/v1/auth/refresh',
      'http://localhost:3000/v1/tasks',
    ]);
  });

  it('refresh gagal: SessionExpiredError', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(unauthorized());
    await expect(api.listTasks()).rejects.toBeInstanceOf(SessionExpiredError);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('dua request yang mendapat 401 bersamaan hanya memakai satu refresh', async () => {
    let tasksCalls = 0;
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).endsWith('/auth/refresh')) return json(200, {});
      tasksCalls += 1;
      return tasksCalls <= 2 ? unauthorized() : json(200, []);
    });

    await Promise.all([api.listTasks(), api.listTasks()]);
    const refreshes = fetch.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'));
    expect(refreshes).toHaveLength(1);
  });

  it('errorKey: kode yang tidak dikenal menjadi GENERIC, dan bisa diganti per layar', () => {
    expect(errorKey(new ApiError(500, 'INTERNAL_ERROR'))).toBe('GENERIC');
    expect(errorKey(new Error('x'))).toBe('GENERIC');
    expect(errorKey(new ApiError(429, 'TOO_MANY_REQUESTS'))).toBe('TOO_MANY_REQUESTS');
    expect(errorKey(new ApiError(400, 'INVALID_CODE'), { INVALID_CODE: 'INVALID_RESET_TOKEN' })).toBe('INVALID_RESET_TOKEN');
  });
});

describe('klien API: tugas', () => {
  it('endpoint tugas memakai method dan path dari docs/api.md; id di-encode', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(200, {}));
    await api.getTask('a/b');
    await api.createTask('Beli sabun');
    await api.updateTask('t1', { done: true });
    await api.deleteTask('t1');

    expect(fetch.mock.calls.map(([url, init]) => [init?.method, url, init?.body])).toEqual([
      ['GET', 'http://localhost:3000/v1/tasks/a%2Fb', undefined],
      ['POST', 'http://localhost:3000/v1/tasks', '{"title":"Beli sabun"}'],
      ['PATCH', 'http://localhost:3000/v1/tasks/t1', '{"done":true}'],
      ['DELETE', 'http://localhost:3000/v1/tasks/t1', undefined],
    ]);
  });

  it('TASK_NOT_FOUND dikenali sebagai tugas yang sudah tidak ada', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json(404, { statusCode: 404, code: 'TASK_NOT_FOUND', message: 'x', error: 'Not Found' }),
    );
    const error = await api.getTask('t1').catch((e: unknown) => e);
    expect(isTaskGone(error)).toBe(true);
    expect(isTaskGone(new ApiError(500, 'INTERNAL_ERROR'))).toBe(false);
  });

  it('urutan sama dengan API: belum selesai dulu, lalu yang terbaru', () => {
    const t = (id: string, done: boolean, createdAt: string): Task => ({
      id, title: id, done, photoUrl: null, createdAt, updatedAt: createdAt,
    });
    const sorted = sortTasks([
      t('lama', false, '2026-12-11T01:00:00.000Z'),
      t('selesai-baru', true, '2026-12-11T09:00:00.000Z'),
      t('baru', false, '2026-12-11T05:00:00.000Z'),
      t('kembar-b', false, '2026-12-11T03:00:00.000Z'),
      t('kembar-a', false, '2026-12-11T03:00:00.000Z'),
    ]);
    expect(sorted.map((x) => x.id)).toEqual(['baru', 'kembar-a', 'kembar-b', 'lama', 'selesai-baru']);
  });
});
