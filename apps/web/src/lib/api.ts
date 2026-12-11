import { DEFAULT_LOCALE } from '@app-todo/shared';

/**
 * Klien REST untuk web (docs/api.md). Token ada di cookie httpOnly yang dipasang API,
 * jadi semua request memakai `credentials: 'include'` dan kode ini tidak pernah memegang token.
 */

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

export interface User {
  id: string;
  email: string;
}

export interface Task {
  id: string;
  title: string;
  done: boolean;
  photoUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Error dari API (`code` dari docs/api.md) atau `NETWORK` kalau server tidak bisa dihubungi. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

/** Sesi sudah habis dan refresh gagal: user harus login lagi. */
export class SessionExpiredError extends Error {
  constructor() {
    super('SESSION_EXPIRED');
    this.name = 'SessionExpiredError';
  }
}

async function request<T>(path: string, init: { method: string; body?: unknown }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/v1${path}`, {
      method: init.method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Accept-Language': DEFAULT_LOCALE,
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK');
  }

  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const code =
      typeof data === 'object' && data !== null && 'code' in data && typeof data.code === 'string'
        ? data.code
        : 'INTERNAL_ERROR';
    throw new ApiError(response.status, code);
  }
  return data as T;
}

/** Hasil refresh: `expired` kalau API menjawab 401 (harus login lagi), `error` untuk gangguan lain (jaringan, 429, 5xx). */
export type RefreshResult = 'ok' | 'expired' | 'error';

// Beberapa request (dan koneksi realtime) yang mendapat 401 bersamaan cukup memakai satu refresh.
let refreshing: Promise<RefreshResult> | undefined;

export function refreshSession(): Promise<RefreshResult> {
  refreshing ??= request('/auth/refresh', { method: 'POST', body: {} })
    .then((): RefreshResult => 'ok')
    .catch((error: unknown): RefreshResult =>
      error instanceof ApiError && error.status === 401 ? 'expired' : 'error',
    )
    .finally(() => {
      refreshing = undefined;
    });
  return refreshing;
}

/**
 * Request yang perlu token. Kalau API menjawab 401, refresh dipanggil sekali lalu request diulang
 * (docs/auth.md). Kalau tetap 401, lempar SessionExpiredError.
 */
async function authed<T>(path: string, init: { method: string; body?: unknown }): Promise<T> {
  try {
    return await request<T>(path, init);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
  }
  if ((await refreshSession()) !== 'ok') throw new SessionExpiredError();
  try {
    return await request<T>(path, init);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw new SessionExpiredError();
    throw error;
  }
}

export const api = {
  register: (email: string, password: string) =>
    request<User>('/auth/register', { method: 'POST', body: { email, password } }),
  verifyEmail: (email: string, code: string, password: string) =>
    request<{ user: User }>('/auth/verify-email', { method: 'POST', body: { email, code, password } }),
  resendCode: (email: string) => request<void>('/auth/resend-code', { method: 'POST', body: { email } }),
  login: (email: string, password: string) =>
    request<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } }),
  logout: () => request<void>('/auth/logout', { method: 'POST', body: {} }),
  forgotPassword: (email: string) =>
    request<void>('/auth/forgot-password', { method: 'POST', body: { email } }),
  verifyResetCode: (email: string, code: string) =>
    request<{ resetToken: string }>('/auth/verify-reset-code', { method: 'POST', body: { email, code } }),
  resetPassword: (resetToken: string, newPassword: string) =>
    request<void>('/auth/reset-password', { method: 'POST', body: { resetToken, newPassword } }),
  listTasks: () => authed<Task[]>('/tasks', { method: 'GET' }),
  getTask: (id: string) => authed<Task>(`/tasks/${encodeURIComponent(id)}`, { method: 'GET' }),
  createTask: (title: string) => authed<Task>('/tasks', { method: 'POST', body: { title } }),
  updateTask: (id: string, changes: { title?: string; done?: boolean }) =>
    authed<Task>(`/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes }),
  deleteTask: (id: string) => authed<void>(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

/** Tugas tidak ada lagi (dihapus di perangkat lain) atau bukan milik user. */
export function isTaskGone(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'TASK_NOT_FOUND';
}

/**
 * Urutan daftar sama dengan API: belum selesai di atas, lalu yang terbaru, lalu id.
 * Dipakai lagi sesudah perubahan di web supaya urutan tidak perlu dimuat ulang.
 */
export function sortTasks(tasks: Task[]): Task[] {
  // Perbandingan string biasa (bukan localeCompare), supaya sama dengan urutan uuid dan tanggal ISO di Postgres.
  const compare = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
  return [...tasks].sort(
    (a, b) => Number(a.done) - Number(b.done) || compare(b.createdAt, a.createdAt) || compare(a.id, b.id),
  );
}

/**
 * Kunci terjemahan (di bawah `errors`) untuk error yang ditampilkan di atas tombol.
 * `overrides` dipakai kalau satu kode punya arti lain di layar tertentu.
 */
export function errorKey(error: unknown, overrides: Partial<Record<string, string>> = {}): string {
  const known = [
    'VALIDATION_ERROR',
    'INVALID_CODE',
    'INVALID_CREDENTIALS',
    'EMAIL_TAKEN',
    'TOO_MANY_REQUESTS',
    'NETWORK',
  ];
  if (!(error instanceof ApiError)) return 'GENERIC';
  return overrides[error.code] ?? (known.includes(error.code) ? error.code : 'GENERIC');
}
