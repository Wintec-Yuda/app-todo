'use client';

import { type TaskFormInput, type TaskFormValues, taskFormSchema } from '@app-todo/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type ReactNode, type RefObject, useCallback, useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/button';
import { CheckIcon, PencilIcon, PlusIcon, SpinnerIcon, TrashIcon } from '@/components/icons';
import { ConfirmDeleteDialog, ReconnectingNotice, TaskTitleForm, Toast, useToast } from '@/components/task-parts';
import { SessionExpiredError, type Task, api, errorKey, isTaskGone, sortTasks } from '@/lib/api';
import { useRealtime } from '@/lib/realtime';

type Status = 'loading' | 'ready' | 'error';

/**
 * Daftar tugas (docs/ui-ux.md). Di web, Tambah dan Ubah berupa form di halaman ini.
 * Centang dan hapus langsung mengubah daftar; kalau API gagal, tugas dikembalikan seperti semula
 * dan pesan singkat tampil di bawah layar. Tambah dan Ubah menunggu jawaban API.
 * Perubahan dari perangkat lain datang lewat realtime: daftar diambil ulang diam-diam.
 */
export function TasksScreen() {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const showToast = toast.show;
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string>();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [editingId, setEditingId] = useState<string>();
  const [deleting, setDeleting] = useState<Task>();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const addInput = useRef<HTMLInputElement>(null);
  /** Tugas yang sedang dicentang atau dihapus di layar ini: versi lokalnya dipertahankan saat sinkron. */
  const pending = useRef(new Set<string>());
  const syncing = useRef({ running: false, again: false });
  const latest = useRef({ tasks, editingId });
  useEffect(() => {
    latest.current = { tasks, editingId };
  });

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      setTasks(sortTasks(await api.listTasks()));
      setStatus('ready');
    } catch (err) {
      // Tidak ada sesi atau sesi habis: kembali ke Login.
      if (err instanceof SessionExpiredError) {
        router.replace('/login');
        return;
      }
      setError(t(`errors.${errorKey(err)}`));
      setStatus('error');
    }
  }, [router, t]);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * Ambil ulang daftar tanpa spinner (event realtime atau tersambung kembali). Event yang datang
   * selama request berjalan digabung menjadi satu request lagi. Gagal: daftar yang ada dibiarkan.
   */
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
        const { tasks: current, editingId: editing } = latest.current;
        const local = new Map(current.map((x) => [x.id, x]));
        const next = server.flatMap((x) => (pending.current.has(x.id) ? (local.get(x.id) ?? []) : [x]));
        setTasks(sortTasks(next));
        setStatus('ready');
        if (editing !== undefined && !next.some((x) => x.id === editing)) {
          // Tugas yang sedang diubah dihapus di perangkat lain.
          setEditingId(undefined);
          showToast(t('tasks.deleted'));
        }
      } while (state.again);
    } catch (err) {
      if (err instanceof SessionExpiredError) router.replace('/login');
    } finally {
      state.running = false;
    }
  }, [router, t, showToast]);

  const realtime = useRealtime({
    onTaskEvent: () => void sync(),
    onConnected: () => void sync(),
    onSessionExpired: () => router.replace('/login'),
  });

  const setBusyFor = (id: string, on: boolean) => {
    setPending(id, on);
    setBusy((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const setPending = (id: string, on: boolean) => {
    if (on) pending.current.add(id);
    else pending.current.delete(id);
  };

  const replace = (task: Task) => setTasks((current) => sortTasks(current.map((x) => (x.id === task.id ? task : x))));
  const remove = (id: string) => setTasks((current) => current.filter((x) => x.id !== id));

  /**
   * Error aksi: sesi habis ke Login; tugas yang sudah dihapus di perangkat lain dibuang dari daftar;
   * selain itu tampilkan `failedKey`. Mengembalikan `true` kalau daftar perlu dikembalikan seperti semula.
   */
  function handleActionError(err: unknown, id: string | undefined, failedKey: string): boolean {
    if (err instanceof SessionExpiredError) {
      router.replace('/login');
      return false;
    }
    if (id && isTaskGone(err)) {
      remove(id);
      if (editingId === id) setEditingId(undefined);
      toast.show(t('tasks.deleted'));
      return false;
    }
    toast.show(t(failedKey));
    return true;
  }

  async function add(title: string): Promise<boolean> {
    try {
      const task = await api.createTask(title);
      setTasks((current) => sortTasks([task, ...current]));
      return true;
    } catch (err) {
      handleActionError(err, undefined, 'tasks.addFailed');
      return false;
    }
  }

  async function toggle(task: Task) {
    setBusyFor(task.id, true);
    replace({ ...task, done: !task.done });
    try {
      replace(await api.updateTask(task.id, { done: !task.done }));
    } catch (err) {
      if (handleActionError(err, task.id, 'tasks.toggleFailed')) replace(task);
    } finally {
      setBusyFor(task.id, false);
    }
  }

  async function rename(task: Task, title: string) {
    try {
      replace(await api.updateTask(task.id, { title }));
      setEditingId(undefined);
    } catch (err) {
      handleActionError(err, task.id, 'tasks.saveFailed');
    }
  }

  async function confirmDelete() {
    const task = deleting;
    if (!task) return;
    setDeleting(undefined);
    setPending(task.id, true);
    remove(task.id);
    try {
      await api.deleteTask(task.id);
    } catch (err) {
      // Sudah dihapus di perangkat lain: hasilnya sama, jadi tidak perlu pesan.
      if (isTaskGone(err)) return;
      if (handleActionError(err, undefined, 'tasks.deleteFailed')) {
        setTasks((current) => (current.some((x) => x.id === task.id) ? current : sortTasks([...current, task])));
      }
    } finally {
      setPending(task.id, false);
    }
  }

  if (status === 'loading') {
    return (
      <main className="flex min-h-screen items-center justify-center text-muted">
        <SpinnerIcon className="size-8" />
        <span className="sr-only">{t('common.loading')}</span>
      </main>
    );
  }

  if (status === 'error') {
    return (
      <main className="mx-auto flex min-h-screen max-w-[640px] flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="alert" className="text-danger">
          {error}
        </p>
        <Button variant="secondary" onClick={() => void load()}>
          {t('common.retry')}
        </Button>
      </main>
    );
  }

  const todo = tasks.filter((x) => !x.done);
  const done = tasks.filter((x) => x.done);
  const itemProps = {
    editingId,
    busy,
    onToggle: (task: Task) => void toggle(task),
    onEdit: (task: Task) => setEditingId(task.id),
    onCancelEdit: () => setEditingId(undefined),
    onRename: rename,
    onDelete: setDeleting,
  };

  return (
    <main className="mx-auto w-full max-w-[640px] px-6 pt-16 pb-24">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t('tasks.title')}</h1>
          {tasks.length > 0 && <p className="mt-1 text-muted">{t('tasks.remaining', { count: todo.length })}</p>}
        </div>
        <SettingsMenu onLogout={realtime.disconnect} />
      </header>
      {realtime.status === 'reconnecting' && <ReconnectingNotice />}

      <AddTaskForm inputRef={addInput} onAdd={add} />

      {tasks.length === 0 ? (
        <div className="mt-16 flex flex-col items-center gap-4 text-center">
          <p className="text-muted">{t('tasks.empty')}</p>
          <Button onClick={() => addInput.current?.focus()}>
            <PlusIcon className="size-5" />
            {t('tasks.addTask')}
          </Button>
        </div>
      ) : (
        <>
          {todo.length > 0 && <TaskGroup tasks={todo} {...itemProps} />}
          {done.length > 0 && (
            <section aria-labelledby="done-heading" className="mt-8">
              <h2 id="done-heading" className="mb-3 px-1 text-sm font-semibold text-muted">
                {t('tasks.doneSection')}
              </h2>
              <TaskGroup tasks={done} {...itemProps} />
            </section>
          )}
        </>
      )}

      {deleting && <ConfirmDeleteDialog onConfirm={() => void confirmDelete()} onCancel={() => setDeleting(undefined)} />}
      <Toast message={toast.message} />
    </main>
  );
}

/** Input judul dengan tombol Tambah di dalam kotaknya (mockup web). */
function AddTaskForm({
  inputRef,
  onAdd,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  onAdd: (title: string) => Promise<boolean>;
}) {
  const t = useTranslations();
  const id = useId();
  const form = useForm<TaskFormInput, unknown, TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    mode: 'onTouched',
    defaultValues: { title: '' },
  });
  const { errors, dirtyFields, isValid, isSubmitting } = form.formState;
  // Input yang masih kosong (misalnya sesudah tugas ditambah) bukan kesalahan; Tambah tetap nonaktif.
  const error = dirtyFields.title ? errors.title?.message : undefined;
  const { ref, ...field } = form.register('title');

  const onSubmit = form.handleSubmit(async ({ title }) => {
    if (await onAdd(title)) {
      form.reset();
      inputRef.current?.focus();
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 mb-6 flex flex-col gap-2">
      <label htmlFor={id} className="sr-only">
        {t('tasks.newLabel')}
      </label>
      <div
        className={`flex items-center gap-2 rounded-xl border bg-surface p-1.5 pl-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25 ${error ? 'border-danger' : 'border-input-border'}`}
      >
        <input
          id={id}
          autoComplete="off"
          placeholder={t('tasks.newPlaceholder')}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
          className="h-11 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted"
          ref={(el) => {
            ref(el);
            inputRef.current = el;
          }}
          {...field}
        />
        <Button type="submit" disabled={!isValid} loading={isSubmitting} className="h-11! shrink-0">
          {t('tasks.add')}
        </Button>
      </div>
      <p id={`${id}-note`} className={`px-1 text-sm ${error ? 'text-danger' : 'text-muted'}`}>
        {error ? t(error) : t('tasks.titleHint')}
      </p>
    </form>
  );
}

type ItemHandlers = {
  editingId?: string;
  busy: ReadonlySet<string>;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onCancelEdit: () => void;
  onRename: (task: Task, title: string) => Promise<void>;
  onDelete: (task: Task) => void;
};

/** Satu kelompok tugas dalam kartu. */
function TaskGroup({ tasks, ...handlers }: ItemHandlers & { tasks: Task[] }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
      {tasks.map((task) => (
        <li key={task.id}>
          {handlers.editingId === task.id ? (
            <div className="p-4">
              <TaskTitleForm
                initial={task.title}
                hideLabel
                onSave={(title) => handlers.onRename(task, title)}
                onCancel={handlers.onCancelEdit}
              />
            </div>
          ) : (
            <TaskRow task={task} {...handlers} />
          )}
        </li>
      ))}
    </ul>
  );
}

function TaskRow({ task, busy, onToggle, onEdit, onDelete }: ItemHandlers & { task: Task }) {
  const t = useTranslations('tasks');
  return (
    <div className="flex min-h-16 items-center gap-3 py-2 pr-2 pl-4">
      <span className="relative flex size-6 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={task.done}
          disabled={busy.has(task.id)}
          onChange={() => onToggle(task)}
          aria-label={task.title}
          className="peer size-6 cursor-pointer appearance-none rounded-md border-[1.5px] border-input-border bg-surface checked:border-primary checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait"
        />
        <CheckIcon className="pointer-events-none absolute hidden size-4 stroke-[3] text-on-primary peer-checked:block" />
      </span>
      <Link
        href={`/tasks/${task.id}`}
        className={`min-w-0 flex-1 rounded py-2 break-words hover:underline focus-visible:outline-2 focus-visible:outline-primary ${task.done ? 'text-muted line-through' : 'text-foreground'}`}
      >
        {task.title}
      </Link>
      <IconButton label={t('editItem', { title: task.title })} onClick={() => onEdit(task)}>
        <PencilIcon className="size-5" />
      </IconButton>
      <IconButton label={t('deleteItem', { title: task.title })} onClick={() => onDelete(task)}>
        <TrashIcon className="size-5" />
      </IconButton>
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
    >
      {children}
    </button>
  );
}

/** Menu Pengaturan; di Rilis 1 isinya hanya Logout (R2 menambah Tema dan Bahasa). */
function SettingsMenu({ onLogout }: { onLogout: () => void }) {
  const t = useTranslations('tasks');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Tutup menu saat klik di luar atau menekan Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function logout() {
    setLeaving(true);
    // Koneksi realtime diputus dulu, supaya tidak mencoba refresh sesi yang sedang ditutup.
    onLogout();
    try {
      await api.logout();
    } catch {
      // Logout di API selalu 204; kalau server tidak bisa dihubungi, user tetap dibawa ke Login.
    }
    router.replace('/login');
  }

  return (
    <div ref={ref} className="relative">
      <Button
        variant="secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="font-normal"
      >
        {t('settings')}
      </Button>
      {open && (
        <div role="menu" className="absolute right-0 z-10 mt-2 min-w-40 rounded-2xl border border-border bg-surface p-2 shadow-sm">
          <button
            type="button"
            role="menuitem"
            disabled={leaving}
            onClick={() => void logout()}
            className="flex h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-danger hover:bg-background disabled:opacity-60"
          >
            {leaving && <SpinnerIcon className="size-4" />}
            {t('logout')}
          </button>
        </div>
      )}
    </div>
  );
}
