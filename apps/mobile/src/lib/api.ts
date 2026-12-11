import { DEFAULT_LOCALE } from '@app-todo/shared';
import { clearTokens, loadTokens, saveTokens, type TokenPair } from './token-store';

/**
 * Klien REST untuk mobile (docs/api.md). Semua request membawa `X-Client: mobile`, jadi API
 * memberi token di body. Access token dikirim di header `Authorization: Bearer`, refresh token
 * di body /auth/refresh dan /auth/logout. Token disimpan di expo-secure-store (token-store.ts).
 *
 * iPhone Simulator memakai localhost Mac. Untuk HP sungguhan, isi EXPO_PUBLIC_API_URL dengan IP Mac.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

/** Batas waktu satu request, supaya layar tidak menunggu selamanya saat jaringan bermasalah. */
const TIMEOUT_MS = 15_000;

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

interface Session extends TokenPair {
  user: User;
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

async function request<T>(path: string, init: { method: string; body?: unknown; accessToken?: string }): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API_URL}/v1${path}`, {
      method: init.method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Accept-Language': DEFAULT_LOCALE,
        'X-Client': 'mobile',
        ...(init.accessToken ? { Authorization: `Bearer ${init.accessToken}` } : {}),
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK');
  } finally {
    clearTimeout(timer);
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

/** Login dan verifikasi email menjawab token; simpan dulu sebelum layar pindah ke daftar tugas. */
async function startSession(session: Session): Promise<{ user: User }> {
  await saveTokens({ accessToken: session.accessToken, refreshToken: session.refreshToken });
  return { user: session.user };
}

/** Hasil refresh: `expired` kalau harus login lagi, `error` untuk gangguan lain (jaringan, 429, 5xx). */
export type RefreshResult = 'ok' | 'expired' | 'error';

// Beberapa request yang mendapat 401 bersamaan cukup memakai satu refresh, karena refresh token
// lama yang dipakai lagi sesudah 10 detik mencabut seluruh sesi (docs/auth.md).
let refreshing: Promise<RefreshResult> | undefined;

export function refreshSession(): Promise<RefreshResult> {
  refreshing ??= (async (): Promise<RefreshResult> => {
    const tokens = await loadTokens();
    if (!tokens) return 'expired';
    try {
      const next = await request<TokenPair>('/auth/refresh', {
        method: 'POST',
        body: { refreshToken: tokens.refreshToken },
      });
      await saveTokens(next);
      return 'ok';
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await clearTokens();
        return 'expired';
      }
      return 'error';
    }
  })().finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

/**
 * Request yang perlu token. Kalau API menjawab 401, refresh dipanggil sekali lalu request diulang
 * (docs/auth.md). Kalau tetap 401 atau refresh ditolak, lempar SessionExpiredError.
 */
async function authed<T>(path: string, init: { method: string; body?: unknown }): Promise<T> {
  const tokens = await loadTokens();
  if (tokens) {
    try {
      return await request<T>(path, { ...init, accessToken: tokens.accessToken });
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
    }
  }
  const refreshed = await refreshSession();
  if (refreshed === 'expired') throw new SessionExpiredError();
  if (refreshed === 'error') throw new ApiError(0, 'NETWORK');
  const fresh = await loadTokens();
  try {
    return await request<T>(path, { ...init, accessToken: fresh?.accessToken });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await clearTokens();
      throw new SessionExpiredError();
    }
    throw error;
  }
}

export const api = {
  register: (email: string, password: string) =>
    request<User>('/auth/register', { method: 'POST', body: { email, password } }),
  verifyEmail: async (email: string, code: string, password: string) =>
    startSession(await request<Session>('/auth/verify-email', { method: 'POST', body: { email, code, password } })),
  resendCode: (email: string) => request<void>('/auth/resend-code', { method: 'POST', body: { email } }),
  login: async (email: string, password: string) =>
    startSession(await request<Session>('/auth/login', { method: 'POST', body: { email, password } })),
  /** Mencabut refresh token perangkat ini. Token di perangkat selalu dihapus, juga kalau API gagal dihubungi. */
  logout: async () => {
    const tokens = await loadTokens();
    try {
      if (tokens) await request<void>('/auth/logout', { method: 'POST', body: { refreshToken: tokens.refreshToken } });
    } catch {
      // Logout tetap berhasil di perangkat; refresh token di server habis sendiri paling lama 7 hari.
    } finally {
      await clearTokens();
    }
  },
  forgotPassword: (email: string) => request<void>('/auth/forgot-password', { method: 'POST', body: { email } }),
  verifyResetCode: (email: string, code: string) =>
    request<{ resetToken: string }>('/auth/verify-reset-code', { method: 'POST', body: { email, code } }),
  resetPassword: (resetToken: string, newPassword: string) =>
    request<void>('/auth/reset-password', { method: 'POST', body: { resetToken, newPassword } }),
  listTasks: () => authed<Task[]>('/tasks', { method: 'GET' }),
  createTask: (title: string) => authed<Task>('/tasks', { method: 'POST', body: { title } }),
  updateTask: (id: string, changes: { title?: string; done?: boolean }) =>
    authed<Task>(`/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes }),
  deleteTask: (id: string) => authed<void>(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

/** Tugas sudah tidak ada (dihapus di perangkat lain). */
export function isTaskGone(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'TASK_NOT_FOUND';
}

/**
 * Urutan daftar sama dengan API dan web: belum selesai di atas, lalu yang terbaru, lalu id.
 * Dipakai lagi sesudah perubahan supaya urutan tidak perlu dimuat ulang.
 */
export function sortTasks(tasks: Task[]): Task[] {
  // Perbandingan string biasa (bukan localeCompare), supaya sama dengan urutan uuid dan tanggal ISO di Postgres.
  const compare = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
  return [...tasks].sort(
    (a, b) => Number(a.done) - Number(b.done) || compare(b.createdAt, a.createdAt) || compare(a.id, b.id),
  );
}

/** Ada token tersimpan: aplikasi langsung membuka daftar tugas, yang lalu memeriksa sesinya ke API. */
export async function hasStoredSession(): Promise<boolean> {
  return (await loadTokens()) !== null;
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
