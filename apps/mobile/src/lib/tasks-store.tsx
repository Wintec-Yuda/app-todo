import { useRouter } from 'expo-router';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, errorKey, isTaskGone, SessionExpiredError, sortTasks, type Task } from './api';
import { type RealtimeStatus, useRealtime } from './realtime';

export type ListStatus = 'loading' | 'ready' | 'error';

/** Hasil simpan judul: `gone` kalau tugas sudah dihapus di perangkat lain. */
export type SaveResult = 'ok' | 'gone' | 'failed';

interface TasksContextValue {
  status: ListStatus;
  /** Kunci terjemahan error saat gagal memuat. */
  error?: string;
  tasks: Task[];
  realtime: RealtimeStatus;
  /** Tugas yang sedang dicentang (checkbox nonaktif sampai API menjawab). */
  busy: ReadonlySet<string>;
  load: () => Promise<void>;
  create: (title: string) => Promise<boolean>;
  toggle: (task: Task) => Promise<void>;
  rename: (id: string, title: string) => Promise<SaveResult>;
  remove: (task: Task) => Promise<void>;
  logout: () => Promise<void>;
  toast?: string;
  showToast: (text: string) => void;
}

const TasksContext = createContext<TasksContextValue | null>(null);

/** Berapa lama pesan singkat di bawah layar tampil. */
export const TOAST_MS = 4000;

/**
 * Data tugas untuk semua layar tugas (Daftar, Detail, Tambah, Ubah), dipasang di `app/tasks/_layout.tsx`.
 * Satu daftar dan satu koneksi realtime, jadi layar Detail dan Ubah yang terbuka di atas Daftar
 * ikut berubah saat ada kabar dari perangkat lain.
 *
 * - Centang dan hapus langsung mengubah daftar; kalau API gagal, dikembalikan dan pesan singkat tampil.
 * - Tambah dan ubah menunggu jawaban API.
 * - Event realtime atau tersambung kembali: daftar diambil ulang diam-diam. Tugas yang sedang dicentang
 *   atau dihapus memakai versi lokal (docs/realtime.md).
 * - Sesi habis di mana pun: kembali ke Login.
 */
export function TasksProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [status, setStatus] = useState<ListStatus>('loading');
  const [error, setError] = useState<string>();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [toast, setToast] = useState<string>();
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pending = useRef(new Set<string>());
  const syncing = useRef({ running: false, again: false });
  const latestTasks = useRef(tasks);
  useEffect(() => {
    latestTasks.current = tasks;
  });

  const showToast = useCallback((text: string) => {
    clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(undefined), TOAST_MS);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const toLogin = useCallback(() => router.replace('/login'), [router]);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      setTasks(sortTasks(await api.listTasks()));
      setStatus('ready');
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        toLogin();
        return;
      }
      setError(`errors.${errorKey(err)}`);
      setStatus('error');
    }
  }, [toLogin]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Ambil ulang tanpa spinner; event selama request berjalan digabung. Gagal: daftar dibiarkan. */
  const sync = useCallback(async () => {
    const state = syncing.current;
    if (state.running) {
      state.again = true;
      return;
    }
    state.running = true;
    try {
      do {
        state.again = false;
        const server = await api.listTasks();
        const local = new Map(latestTasks.current.map((x) => [x.id, x]));
        const next = server.flatMap((x) => (pending.current.has(x.id) ? (local.get(x.id) ?? []) : [x]));
        setTasks(sortTasks(next));
        setStatus('ready');
      } while (state.again);
    } catch (err) {
      if (err instanceof SessionExpiredError) toLogin();
    } finally {
      state.running = false;
    }
  }, [toLogin]);

  const realtime = useRealtime({
    onTaskEvent: () => void sync(),
    onConnected: () => void sync(),
    onSessionExpired: toLogin,
  });

  const replace = (task: Task) => setTasks((current) => sortTasks(current.map((x) => (x.id === task.id ? task : x))));
  const drop = (id: string) => setTasks((current) => current.filter((x) => x.id !== id));
  const setPending = (id: string, on: boolean) => {
    if (on) pending.current.add(id);
    else pending.current.delete(id);
  };

  /** Sesi habis ke Login (true), tugas sudah dihapus di perangkat lain dibuang dari daftar (true). */
  function handleCommon(err: unknown, id: string | undefined): boolean {
    if (err instanceof SessionExpiredError) {
      toLogin();
      return true;
    }
    if (id && isTaskGone(err)) {
      drop(id);
      return true;
    }
    return false;
  }

  async function create(title: string): Promise<boolean> {
    try {
      const task = await api.createTask(title);
      setTasks((current) => sortTasks([task, ...current.filter((x) => x.id !== task.id)]));
      return true;
    } catch (err) {
      if (!handleCommon(err, undefined)) showToast(t('tasks.addFailed'));
      return false;
    }
  }

  async function toggle(task: Task) {
    setPending(task.id, true);
    setBusy((current) => new Set(current).add(task.id));
    replace({ ...task, done: !task.done });
    try {
      replace(await api.updateTask(task.id, { done: !task.done }));
    } catch (err) {
      if (handleCommon(err, task.id)) {
        if (isTaskGone(err)) showToast(t('tasks.deleted'));
      } else {
        replace(task);
        showToast(t('tasks.toggleFailed'));
      }
    } finally {
      setPending(task.id, false);
      setBusy((current) => {
        const next = new Set(current);
        next.delete(task.id);
        return next;
      });
    }
  }

  async function rename(id: string, title: string): Promise<SaveResult> {
    try {
      replace(await api.updateTask(id, { title }));
      return 'ok';
    } catch (err) {
      if (isTaskGone(err)) {
        drop(id);
        return 'gone';
      }
      if (!handleCommon(err, id)) showToast(t('tasks.saveFailed'));
      return 'failed';
    }
  }

  async function remove(task: Task) {
    setPending(task.id, true);
    drop(task.id);
    try {
      await api.deleteTask(task.id);
    } catch (err) {
      // Sudah dihapus di perangkat lain: hasilnya sama, jadi tidak perlu pesan.
      if (isTaskGone(err) || handleCommon(err, undefined)) return;
      setTasks((current) => (current.some((x) => x.id === task.id) ? current : sortTasks([...current, task])));
      showToast(t('tasks.deleteFailed'));
    } finally {
      setPending(task.id, false);
    }
  }

  async function logout() {
    // Koneksi realtime diputus dulu, supaya tidak mencoba refresh sesi yang sedang ditutup.
    realtime.disconnect();
    await api.logout();
    toLogin();
  }

  const value: TasksContextValue = {
    status,
    error,
    tasks,
    realtime: realtime.status,
    busy,
    load,
    create,
    toggle,
    rename,
    remove,
    logout,
    toast,
    showToast,
  };
  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>;
}

export function useTasks(): TasksContextValue {
  const value = useContext(TasksContext);
  if (!value) throw new Error('useTasks dipakai di luar TasksProvider');
  return value;
}

/**
 * Tugas dengan id tertentu untuk layar Detail dan Ubah. `gone` menjadi true (dan tetap true)
 * kalau daftar sudah dimuat tetapi tugas itu tidak ada, misalnya dihapus di perangkat lain.
 */
export function useTask(id: string): { task?: Task; gone: boolean } {
  const { status, tasks } = useTasks();
  const task = useMemo(() => tasks.find((x) => x.id === id), [tasks, id]);
  const [gone, setGone] = useState(false);
  const missing = status === 'ready' && !task;
  useEffect(() => {
    if (missing) setGone(true);
  }, [missing]);
  return { task: gone ? undefined : task, gone: gone || missing };
}
