import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { API_URL, refreshSession } from './api';
import { loadTokens } from './token-store';

/**
 * Kabar perubahan tugas lewat Socket.IO (docs/realtime.md). Socket hanya memberi tahu;
 * data tetap diambil ulang lewat REST. Logikanya sama dengan web (apps/web/src/lib/realtime.ts),
 * bedanya token dikirim di `auth.token`.
 *
 * - `auth` berupa fungsi, jadi setiap kali menyambung (juga sambung ulang otomatis Socket.IO)
 *   access token terbaru dibaca dari penyimpanan; sesudah refresh tidak perlu mengubah apa pun.
 * - Koneksi ditolak (token habis) atau diputus server (token habis saat tersambung):
 *   refresh lalu menyambung lagi. Refresh ditolak: sesi habis, user ke Login.
 * - Setiap kali tersambung (juga yang pertama), daftar diambil ulang.
 */

export type TaskEventName = 'task:created' | 'task:updated' | 'task:deleted';
export const TASK_EVENTS: readonly TaskEventName[] = ['task:created', 'task:updated', 'task:deleted'];

/** `reconnecting`: koneksi putus atau gagal; layar menampilkan "Menyambung lagi…". */
export type RealtimeStatus = 'connecting' | 'online' | 'reconnecting';

/** Jeda sebelum mencoba lagi kalau refresh tidak bisa dihubungi, atau koneksi tetap ditolak sesudah refresh. */
export const REALTIME_RETRY_MS = 5000;

export interface RealtimeHandlers {
  onTaskEvent?: (event: TaskEventName, taskId: string) => void;
  /** Baru tersambung: ambil ulang data. */
  onConnected?: () => void;
  onStatus?: (status: RealtimeStatus) => void;
  /** Refresh ditolak: user harus login lagi. */
  onSessionExpired?: () => void;
}

/** Membuka koneksi. Mengembalikan fungsi untuk memutusnya. */
export function connectRealtime(handlers: RealtimeHandlers): () => void {
  let stopped = false;
  let refreshedSinceConnect = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const socket = io(API_URL, {
    transports: ['websocket'],
    autoConnect: false,
    auth: (cb) => {
      // Token tidak terbaca: server menolak, lalu alur refresh di bawah yang menangani.
      void loadTokens().then(
        (tokens) => cb({ token: tokens?.accessToken ?? '' }),
        () => cb({ token: '' }),
      );
    },
  });

  socket.on('connect', () => {
    refreshedSinceConnect = false;
    handlers.onStatus?.('online');
    handlers.onConnected?.();
  });

  socket.on('disconnect', (reason) => {
    if (stopped) return;
    handlers.onStatus?.('reconnecting');
    // Diputus server = access token habis. Alasan lain (jaringan) disambung ulang otomatis oleh Socket.IO.
    if (reason === 'io server disconnect') schedule(reauthenticate, 0);
  });

  socket.on('connect_error', () => {
    if (stopped) return;
    handlers.onStatus?.('reconnecting');
    // Ditolak middleware server (token tidak ada atau habis): Socket.IO tidak mencoba lagi sendiri.
    if (!socket.active) schedule(reauthenticate, refreshedSinceConnect ? REALTIME_RETRY_MS : 0);
  });

  for (const event of TASK_EVENTS) {
    socket.on(event, (body: unknown) => {
      const taskId = (body as { taskId?: unknown } | null)?.taskId;
      if (typeof taskId === 'string') handlers.onTaskEvent?.(event, taskId);
    });
  }

  function schedule(fn: () => Promise<void>, ms: number) {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => void fn(), ms);
  }

  async function reauthenticate() {
    refreshedSinceConnect = true;
    const result = await refreshSession();
    if (stopped) return;
    if (result === 'expired') {
      stop();
      handlers.onSessionExpired?.();
    } else if (result === 'error') {
      schedule(reauthenticate, REALTIME_RETRY_MS);
    } else {
      socket.connect();
    }
  }

  function stop() {
    stopped = true;
    clearTimeout(retryTimer);
    socket.removeAllListeners();
    socket.disconnect();
  }

  socket.connect();
  return stop;
}

/**
 * Satu koneksi realtime selama `enabled` (dipakai TasksProvider untuk semua layar tugas).
 * Handler terbaru selalu dipakai tanpa menyambung ulang.
 *
 * Aplikasi ke background: koneksi diputus. Dibuka lagi: koneksi baru, yang mengambil ulang daftar
 * begitu tersambung (docs/realtime.md). `disconnect` dipanggil sebelum Logout dan tidak dibuka lagi.
 */
export function useRealtime(handlers: Omit<RealtimeHandlers, 'onStatus'>, enabled = true): {
  status: RealtimeStatus;
  disconnect: () => void;
} {
  const [status, setStatus] = useState<RealtimeStatus>('connecting');
  const latest = useRef(handlers);
  const stopRef = useRef<(() => void) | undefined>(undefined);
  const closed = useRef(false);

  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;

    const start = () => {
      if (closed.current || stopRef.current) return;
      setStatus('connecting');
      stopRef.current = connectRealtime({
        onTaskEvent: (event, taskId) => latest.current.onTaskEvent?.(event, taskId),
        onConnected: () => latest.current.onConnected?.(),
        onSessionExpired: () => latest.current.onSessionExpired?.(),
        onStatus: setStatus,
      });
    };
    const stop = () => {
      stopRef.current?.();
      stopRef.current = undefined;
    };

    start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') start();
      else if (state === 'background') stop();
    });
    return () => {
      subscription.remove();
      stop();
    };
  }, [enabled]);

  return {
    status,
    disconnect: () => {
      closed.current = true;
      stopRef.current?.();
      stopRef.current = undefined;
    },
  };
}
